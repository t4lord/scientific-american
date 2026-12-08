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
  'qafilah', 'manhal', 'darah', 'uloom', 'faisalsci'
]);

function normalizeDigits(str) {
  return String(str || '').replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660));
}

function normalizeUsername(str) {
  return String(str || '').trim().replace(/\s+/g, ' ').slice(0, 32);
}

async function hashUserPin(username, pin) {
  const data = new TextEncoder().encode(`${username}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function verifyUserPin(env, rawUsername, rawPin) {
  const username = normalizeUsername(rawUsername);
  const pin = normalizeDigits(rawPin).trim();
  if (!/^\d{4}$/.test(pin)) return { ok: false, status: 400, error: 'الرجاء إدخال رقم سري من ٤ أرقام فقط' };
  const user = await env.DB.prepare('SELECT username, pin_hash FROM users WHERE LOWER(username) = LOWER(?)')
    .bind(username)
    .first();
  if (!user || !user.pin_hash) {
    return { ok: false, status: 401, error: 'بيانات المستخدم غير صالحة' };
  }
  const pinHash = await hashUserPin(user.username, pin);
  if (user.pin_hash !== pinHash) {
    return { ok: false, status: 401, error: 'الاسم أو الرقم السري غير صحيح' };
  }
  return { ok: true, pin, username: user.username };
}

function assetPathFor(pub, issueNum) {
  if (pub === 'qafilah' && issueNum > 1) {
    const padded = String(issueNum).padStart(3, '0');
    return `/archive/qafilah/issue-${padded}.json`;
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

async function hashAdminPin(pin) {
  const data = new TextEncoder().encode(`admin:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function safeDecodeHeader(val) {
  if (!val) return '';
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

async function isAuthorized(request, env, bodyPin) {
  const provided = bodyPin !== undefined ? String(bodyPin) : safeDecodeHeader(request.headers.get('X-Admin-Pin') || '');
  if (provided) {
    const row = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'admin_pin_hash'")
      .first()
      .catch(() => null);
    if (row && row.value) {
      if ((await hashAdminPin(provided)) === row.value) return true;
    } else {
      const expected = env.ADMIN_PIN ? String(env.ADMIN_PIN) : '';
      if (Boolean(expected) && provided === expected) return true;
    }
  }
  const hdrUser = safeDecodeHeader(request.headers.get('X-User-Name') || '').trim().slice(0, 32);
  const hdrPin = normalizeDigits(request.headers.get('X-User-Pin') || '').trim();
  if (hdrUser && /^\d{4}$/.test(hdrPin)) {
    const user = await env.DB.prepare('SELECT pin_hash, role FROM users WHERE username = ?')
      .bind(hdrUser)
      .first()
      .catch(() => null);
    if (user && user.role === 'admin' && user.pin_hash === (await hashUserPin(hdrUser, hdrPin))) {
      return true;
    }
  }
  return false;
}

async function isApprovedUser(request, env) {
  if (await isAuthorized(request, env)) return true;
  const hdrUser = safeDecodeHeader(request.headers.get('X-User-Name') || '').trim().slice(0, 32);
  const hdrPin = normalizeDigits(request.headers.get('X-User-Pin') || '').trim();
  if (!hdrUser || !/^\d{4}$/.test(hdrPin)) return false;
  const user = await env.DB.prepare('SELECT pin_hash, role, approved FROM users WHERE username = ?')
    .bind(hdrUser)
    .first()
    .catch(() => null);
  if (!user || user.pin_hash !== (await hashUserPin(hdrUser, hdrPin))) return false;
  return Boolean(user.approved || user.role === 'admin');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/issue' && request.method === 'GET') {
      if (!(await isApprovedUser(request, env))) {
        return json({ error: 'المحتوى متاح للمستخدمين المعتمدين من المدير فقط' }, 403);
      }
      const pub = url.searchParams.get('pub') || 'qafilah';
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
      if (!(await isAuthorized(request, env, body.pin || ''))) {
        return json({ ok: false, error: 'رمز الإدارة غير صحيح' }, 401);
      }
      return json({ ok: true });
    }

    if (url.pathname === '/api/admin/change-pin' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (!(await isAuthorized(request, env, body.currentPin))) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const newPin = String(body.newPin || '').trim();
      if (newPin.length < 4 || newPin.length > 64) {
        return json({ ok: false, error: 'يجب أن يكون رمز الإدارة الجديد ٤ خانات على الأقل' }, 400);
      }
      const pinHash = await hashAdminPin(newPin);
      await env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('admin_pin_hash', ?, CURRENT_TIMESTAMP)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
      )
        .bind(pinHash)
        .run();
      return json({ ok: true });
    }

    if (url.pathname === '/api/admin/users-progress' && request.method === 'GET') {
      if (!(await isAuthorized(request, env))) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const [usersRes, progRes] = await Promise.all([
        env.DB.prepare('SELECT username, role, approved, created_at FROM users ORDER BY created_at DESC LIMIT 200').all(),
        env.DB.prepare(
          'SELECT username, pub, issue_num, page_index, visited_pages, is_completed, completed_at, updated_at FROM reading_progress ORDER BY updated_at DESC'
        ).all()
      ]);
      return json({
        ok: true,
        users: usersRes.results || [],
        progress: progRes.results || []
      });
    }

    if (url.pathname === '/api/admin/approve-user' && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const username = String(body.username || '').trim().slice(0, 32);
      const approved = body.approved ? 1 : 0;
      if (!username) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      const res = await env.DB.prepare('UPDATE users SET approved = ? WHERE username = ?')
        .bind(approved, username)
        .run();
      return json({ ok: true, username, approved: Boolean(approved), changes: res.meta?.changes ?? 0 });
    }

    if (url.pathname === '/api/admin/user-role' && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const username = String(body.username || '').trim().slice(0, 32);
      const role = body.role === 'admin' ? 'admin' : body.role === 'user' ? 'user' : null;
      if (!username || !role) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      const res = await env.DB.prepare(
        "UPDATE users SET role = ?, approved = CASE WHEN ? = 'admin' THEN 1 ELSE approved END WHERE username = ?"
      )
        .bind(role, role, username)
        .run();
      return json({ ok: true, username, role, changes: res.meta?.changes ?? 0 });
    }

    if (url.pathname === '/api/admin/delete-user' && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
        return json({ ok: false, error: 'غير مصرح' }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const username = String(body.username || '').trim().slice(0, 32);
      if (!username) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      await env.DB.batch([
        env.DB.prepare('DELETE FROM reading_progress WHERE username = ?').bind(username),
        env.DB.prepare('DELETE FROM users WHERE username = ?').bind(username)
      ]);
      return json({ ok: true, username });
    }

    if (url.pathname === '/api/delete-section' && request.method === 'POST') {
      if (!(await isAuthorized(request, env))) {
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
      if (!(await isAuthorized(request, env))) {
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
      if (!(await isAuthorized(request, env))) {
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

    if (url.pathname === '/api/users' && request.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT username FROM users ORDER BY created_at DESC LIMIT 50'
      ).all();
      return json({ ok: true, users: (results || []).map(r => r.username) });
    }

    if (url.pathname === '/api/login' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const username = normalizeUsername(body.username);
      const pin = normalizeDigits(body.pin).trim();
      if (!username) {
        return json({ ok: false, error: 'الرجاء إدخال اسم المستخدم' }, 400);
      }
      if (!/^\d{4}$/.test(pin)) {
        return json({ ok: false, error: 'الرجاء إدخال رقم سري من ٤ أرقام فقط' }, 400);
      }
      const existing = await env.DB.prepare(
        'SELECT username, pin_hash, role, approved FROM users WHERE LOWER(username) = LOWER(?)'
      )
        .bind(username)
        .first();
      let canonicalUser = username;
      let role = 'user';
      let approved = false;
      if (!existing) {
        const pinHash = await hashUserPin(canonicalUser, pin);
        await env.DB.prepare("INSERT INTO users (username, pin_hash, role, approved) VALUES (?, ?, 'user', 0)")
          .bind(canonicalUser, pinHash)
          .run();
      } else {
        canonicalUser = existing.username;
        role = existing.role || 'user';
        approved = Boolean(existing.approved || role === 'admin');
        const pinHash = await hashUserPin(canonicalUser, pin);
        if (!existing.pin_hash) {
          await env.DB.prepare('UPDATE users SET pin_hash = ? WHERE username = ?')
            .bind(pinHash, canonicalUser)
            .run();
        } else if (existing.pin_hash !== pinHash) {
          return json({ ok: false, error: 'اسم المستخدم مسجل مسبقاً أو الرقم السري غير صحيح' }, 401);
        }
      }
      const { results } = await env.DB.prepare(
        'SELECT pub, issue_num, page_index, visited_pages, is_completed, completed_at, updated_at FROM reading_progress WHERE username = ?'
      )
        .bind(canonicalUser)
        .all();
      return json({ ok: true, username: canonicalUser, role, approved, progress: results || [] });
    }

    if (url.pathname === '/api/progress' && request.method === 'GET') {
      const username = normalizeUsername(url.searchParams.get('user'));
      const rawPin = request.headers.get('x-user-pin') || url.searchParams.get('pin') || '';
      if (!username) return json({ ok: false, error: 'Missing user' }, 400);
      const auth = await verifyUserPin(env, username, rawPin);
      if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
      const userRow = await env.DB.prepare('SELECT role, approved FROM users WHERE username = ?')
        .bind(auth.username)
        .first()
        .catch(() => null);
      const { results } = await env.DB.prepare(
        'SELECT pub, issue_num, page_index, visited_pages, is_completed, completed_at, updated_at FROM reading_progress WHERE username = ?'
      )
        .bind(auth.username)
        .all();
      return json({
        ok: true,
        role: userRow?.role || 'user',
        approved: Boolean(userRow?.approved || userRow?.role === 'admin'),
        progress: results || []
      });
    }

    if (url.pathname === '/api/progress' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const username = normalizeUsername(body.username);
      const rawPin = request.headers.get('x-user-pin') || body.pin || '';
      const pub = String(body.pub || '');
      const issueNum = Number(body.issue);
      const pageIndex = Number(body.pageIndex);
      const visitedPages = Array.isArray(body.visitedPages)
        ? JSON.stringify(body.visitedPages.filter(n => Number.isInteger(n) && n >= 0).slice(0, 500))
        : '[]';
      const isCompleted = body.isCompleted ? 1 : 0;
      const completedAt = isCompleted ? (typeof body.completedAt === 'string' && body.completedAt ? body.completedAt : new Date().toISOString()) : null;
      if (
        !username ||
        !ALLOWED_PUBS.has(pub) ||
        !Number.isInteger(issueNum) || issueNum < 1 ||
        !Number.isInteger(pageIndex) || pageIndex < 0
      ) {
        return json({ ok: false, error: 'Invalid progress payload' }, 400);
      }
      const auth = await verifyUserPin(env, username, rawPin);
      if (!auth.ok) return json({ ok: false, error: auth.error }, auth.status);
      await env.DB.prepare(
        `INSERT INTO reading_progress (username, pub, issue_num, page_index, visited_pages, is_completed, completed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(username, pub, issue_num)
         DO UPDATE SET
           page_index = excluded.page_index,
           visited_pages = excluded.visited_pages,
           is_completed = CASE WHEN reading_progress.is_completed = 1 THEN 1 ELSE excluded.is_completed END,
           completed_at = COALESCE(reading_progress.completed_at, excluded.completed_at),
           updated_at = CURRENT_TIMESTAMP`
      )
        .bind(auth.username, pub, issueNum, pageIndex, visitedPages, isCompleted, completedAt)
        .run();
      return json({ ok: true });
    }

    return env.ASSETS.fetch(request);
  }
};
