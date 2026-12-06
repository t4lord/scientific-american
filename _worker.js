function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

const ALLOWED_PUBS = new Set([
  'muqtataf', 'rawda', 'hilal', 'risala', 'thaqafa', 'kateb', 'arabi', 'marifa',
  'science', 'youth'
]);

function assetPathFor(pub, issueNum) {
  if (pub === 'youth') {
    const padded = String(issueNum).padStart(2, '0');
    return `/archive/youth/issue-${padded}.json`;
  }
  if (ALLOWED_PUBS.has(pub)) {
    return `/archive/${pub}.json`;
  }
  return null;
}

async function queryIssue(env, pub, issueNum) {
  const issueRow = await env.DB.prepare(
    'SELECT date, source FROM issues WHERE pub = ? AND issue_num = ?'
  )
    .bind(pub, issueNum)
    .first();
  if (!issueRow) return null;

  const { results } = await env.DB.prepare(
    'SELECT id, page, title, text, x, y, width, image, highlight FROM sections WHERE pub = ? AND issue_num = ? ORDER BY sort_order ASC, id ASC'
  )
    .bind(pub, issueNum)
    .all();

  return {
    issue: issueNum,
    date: issueRow.date,
    source: issueRow.source,
    sections: (results || []).map(row => ({
      id: row.id,
      ...(row.page != null ? { page: row.page } : {}),
      title: row.title,
      text: row.text,
      x: row.x,
      y: row.y,
      width: row.width,
      image: row.image,
      highlight: row.highlight ? JSON.parse(row.highlight) : null
    }))
  };
}

async function seedIssueFromAssets(env, pub, issueNum, requestUrl) {
  const path = assetPathFor(pub, issueNum);
  if (!path) return null;

  const assetRes = await env.ASSETS.fetch(new Request(new URL(path, requestUrl).toString()));
  if (!assetRes.ok) return null;

  const data = await assetRes.json();
  const stmts = [
    env.DB.prepare(
      'INSERT OR IGNORE INTO issues (pub, issue_num, date, source) VALUES (?, ?, ?, ?)'
    ).bind(pub, issueNum, data.date || '', data.source || '')
  ];

  const sections = Array.isArray(data.sections) ? data.sections : [];
  sections.forEach((s, idx) => {
    stmts.push(
      env.DB.prepare(
        'INSERT INTO sections (pub, issue_num, sort_order, page, title, text, x, y, width, image, highlight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        pub,
        issueNum,
        idx,
        s.page ?? null,
        s.title,
        s.text,
        Number(s.x),
        Number(s.y),
        Number(s.width),
        s.image,
        s.highlight ? JSON.stringify(s.highlight) : null
      )
    );
  });

  await env.DB.batch(stmts);
  return queryIssue(env, pub, issueNum);
}

function isAuthorized(request, env, bodyPin) {
  const expected = env.ADMIN_PIN ? String(env.ADMIN_PIN) : '';
  if (!expected) return false;
  const provided = bodyPin !== undefined ? String(bodyPin) : (request.headers.get('X-Admin-Pin') || '');
  return provided === expected;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/issue' && request.method === 'GET') {
      const pub = url.searchParams.get('pub') || 'muqtataf';
      const issueNum = Number(url.searchParams.get('issue') || '1');
      if (!ALLOWED_PUBS.has(pub) || !Number.isInteger(issueNum) || issueNum < 1) {
        return json({ error: 'Invalid parameters' }, 400);
      }

      let payload = await queryIssue(env, pub, issueNum);
      if (!payload) {
        payload = await seedIssueFromAssets(env, pub, issueNum, request.url);
      }
      if (!payload) {
        return json({ error: 'Issue not found' }, 404);
      }
      return json(payload);
    }

    if (url.pathname === '/api/auth' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!isAuthorized(request, env, body.pin || '')) {
        return json({ ok: false, error: 'رمز الإدارة غير صحيح' }, 401);
      }
      return json({ ok: true });
    }

    if (url.pathname === '/api/delete-section' && request.method === 'POST') {
      if (!isAuthorized(request, env)) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      const pub = String(body.pub || '');
      if (!Number.isInteger(id) || id < 1 || !ALLOWED_PUBS.has(pub)) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      const res = await env.DB.prepare('DELETE FROM sections WHERE id = ? AND pub = ?')
        .bind(id, pub)
        .run();
      return json({ ok: true, deletedId: id, changes: res.meta?.changes ?? 0 });
    }

    if (url.pathname === '/api/update-section' && request.method === 'POST') {
      if (!isAuthorized(request, env)) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      const pub = String(body.pub || '');
      const text = typeof body.text === 'string' ? body.text : null;
      const title = typeof body.title === 'string' ? body.title.trim() : null;
      if (!Number.isInteger(id) || id < 1 || !ALLOWED_PUBS.has(pub) || text === null) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      const res = title
        ? await env.DB.prepare('UPDATE sections SET title = ?, text = ? WHERE id = ? AND pub = ?')
            .bind(title, text, id, pub)
            .run()
        : await env.DB.prepare('UPDATE sections SET text = ? WHERE id = ? AND pub = ?')
            .bind(text, id, pub)
            .run();
      return json({ ok: true, id, changes: res.meta?.changes ?? 0 });
    }

    if (url.pathname === '/api/seed-all' && request.method === 'POST') {
      if (!isAuthorized(request, env)) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      let seeded = 0;
      const targets = [['science', 1]];
      for (let i = 1; i <= 52; i++) targets.push(['youth', i]);
      for (const [pub, num] of targets) {
        const existing = await env.DB.prepare(
          'SELECT 1 FROM issues WHERE pub = ? AND issue_num = ?'
        )
          .bind(pub, num)
          .first();
        if (!existing) {
          const ok = await seedIssueFromAssets(env, pub, num, request.url);
          if (ok) seeded++;
        }
      }
      return json({ ok: true, seeded });
    }

    return env.ASSETS.fetch(request);
  }
};
