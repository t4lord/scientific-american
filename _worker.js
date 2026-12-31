const SESSION_TTL_SECONDS = 12 * 60 * 60;
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getSessionKey(env) {
  const secret = String(env.SESSION_SECRET || env.ADMIN_PIN || 'waraq-session-fallback-v1');
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function createSessionCookie(env, payload, requestUrl) {
  const data = { ...payload, exp: Date.now() + SESSION_TTL_MS };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(data)));
  const key = await getSessionKey(env);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  const token = `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
  const isHttps = new URL(requestUrl).protocol === 'https:';
  return `waraq_session=${token}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax${isHttps ? '; Secure' : ''}`;
}

function clearSessionCookie(requestUrl) {
  const isHttps = new URL(requestUrl).protocol === 'https:';
  return `waraq_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${isHttps ? '; Secure' : ''}`;
}

async function readSessionCookie(request, env) {
  const cookieHdr = request.headers.get('Cookie') || '';
  const match = cookieHdr.match(/(?:^|;\s*)waraq_session=([^;]+)/);
  if (!match) return null;
  const parts = match[1].split('.');
  if (parts.length !== 2) return null;
  try {
    const key = await getSessionKey(env);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(parts[1]),
      new TextEncoder().encode(parts[0])
    );
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0])));
    if (!payload || typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

async function verifyAdminAccount(request, env, bodyUser, bodyPin) {
  const rawUser = bodyUser !== undefined
    ? normalizeUsername(bodyUser)
    : normalizeUsername(safeDecodeHeader(request.headers.get('X-User-Name') || ''));
  const rawPin = bodyPin !== undefined
    ? normalizeDigits(bodyPin).trim()
    : normalizeDigits(request.headers.get('X-User-Pin') || '').trim();
  if (rawUser && /^\d{4}$/.test(rawPin)) {
    const user = await env.DB.prepare('SELECT username, pin_hash, role FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(rawUser)
      .first()
      .catch(() => null);
    if (user && user.role === 'admin' && user.pin_hash === (await hashUserPin(user.username, rawPin))) {
      return { ok: true, username: user.username, role: 'admin' };
    }
    return { ok: false };
  }
  const session = await readSessionCookie(request, env);
  if (session && session.role === 'admin' && session.username) {
    const user = await env.DB.prepare('SELECT username, role FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(session.username)
      .first()
      .catch(() => null);
    if (user && user.role === 'admin') {
      return { ok: true, username: user.username, role: 'admin' };
    }
  }
  return { ok: false };
}

const ALLOWED_PUBS = new Set([
  'qafilah', 'manhal', 'darah', 'uloom', 'faisalsci', 'sa', 'rep'
]);

const ENCYCLOPEDIA_FIELDS = {
  birds: { label: 'الطيور', starterGroups: ['طيور جارحة', 'طيور مغردة', 'طيور مائية'] },
  minerals: { label: 'المعادن والأحجار', starterGroups: ['أحجار كريمة', 'معادن طبيعية', 'صخور نادرة'] },
  plants: { label: 'النباتات والزهور', starterGroups: ['زهور برية', 'نباتات عطرية', 'أشجار وشجيرات'] },
  coins: { label: 'العملات', starterGroups: ['عملات إسلامية وتاريخية', 'عملات ورقية', 'عملات تذكارية'] },
  inventions: { label: 'الاختراعات', starterGroups: ['اختراعات علمية', 'تقنيات حديثة', 'ابتكارات طبية وهندسية'] },
  marine: { label: 'الكائنات البحرية', starterGroups: ['أسماك', 'شعاب مرجانية ورخويات', 'ثدييات بحرية'] },
  landmarks: { label: 'المعالم التاريخية', starterGroups: ['قلاع وحصون', 'مساجد وآثار إسلامية', 'معالم حضارية قديمة'] },
  aircraft: { label: 'الطائرات', starterGroups: ['طائرات مدنية', 'طائرات تاريخية', 'طائرات مروحية وشراعية'] }
};

function getLevelForCount(count) {
  if (count >= 30) return { id: 'expert', label: 'خبير', rank: 4 };
  if (count >= 15) return { id: 'researcher', label: 'باحث', rank: 3 };
  if (count >= 5) return { id: 'explorer', label: 'مستكشف', rank: 2 };
  return { id: 'beginner', label: 'مبتدئ', rank: 1 };
}

async function getEncyclopediaAuth(request, env) {
  const isAdmin = await isAuthorized(request, env);
  const hdrUser = normalizeUsername(safeDecodeHeader(request.headers.get('X-User-Name') || ''));
  const hdrPin = normalizeDigits(request.headers.get('X-User-Pin') || '').trim();
  if (hdrUser && /^\d{4}$/.test(hdrPin)) {
    const user = await env.DB.prepare('SELECT username, pin_hash, role, approved FROM users WHERE LOWER(username) = LOWER(?)')
      .bind(hdrUser)
      .first()
      .catch(() => null);
    if (user && user.pin_hash === (await hashUserPin(user.username, hdrPin))) {
      return {
        ok: true,
        username: user.username,
        approved: Boolean(user.approved || user.role === 'admin'),
        isAdmin: isAdmin || user.role === 'admin'
      };
    }
  }
  if (isAdmin) {
    return { ok: true, username: null, approved: true, isAdmin: true };
  }
  return { ok: false, username: null, approved: false, isAdmin: false };
}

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
  const existing = await queryIssue(env, pub, issueNum);
  if (existing && existing.sections && existing.sections.length > 0) {
    return existing;
  }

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
        'INSERT OR IGNORE INTO sections (pub, issue_num, sort_order, page, title, text, x, y, width, image, highlight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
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
      const existing = await readSessionCookie(request, env);
      const cookie = await createSessionCookie(env, {
        username: existing?.username || null,
        role: existing?.role || 'admin',
        adminPin: true
      }, request.url);
      return json({ ok: true }, 200, { 'Set-Cookie': cookie });
    }

    if (url.pathname === '/api/mechanics/auth' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const admin = await verifyAdminAccount(request, env, body.username, body.pin);
      if (!admin.ok) {
        return json({ ok: false, error: 'هذا المختبر متاح لحسابات المدير فقط' }, 403);
      }
      const cookie = await createSessionCookie(env, {
        username: admin.username,
        role: 'admin',
        approved: true
      }, request.url);
      return json({ ok: true, username: admin.username, role: 'admin' }, 200, { 'Set-Cookie': cookie });
    }

    if (url.pathname === '/api/logout' && request.method === 'POST') {
      return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request.url) });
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
        env.DB.prepare('DELETE FROM encyclopedia_items WHERE username = ?').bind(username),
        env.DB.prepare('DELETE FROM encyclopedia_groups WHERE username = ?').bind(username),
        env.DB.prepare('DELETE FROM encyclopedia_profiles WHERE username = ?').bind(username),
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
      const cookie = await createSessionCookie(env, {
        username: canonicalUser,
        role,
        approved
      }, request.url);
      return json({ ok: true, username: canonicalUser, role, approved, progress: results || [] }, 200, { 'Set-Cookie': cookie });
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

    // --- Personal Encyclopedia APIs ---
    if (url.pathname.startsWith('/api/encyclopedia/photo/') && request.method === 'GET') {
      const key = decodeURIComponent(url.pathname.slice('/api/encyclopedia/photo/'.length));
      if (!key || key.includes('..') || !env.MEDIA) {
        return new Response('Not found', { status: 404 });
      }
      const obj = await env.MEDIA.get(key);
      if (!obj) return new Response('Not found', { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(obj.body, { headers });
    }

    if (url.pathname === '/api/encyclopedia/me' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username) {
        return json({ ok: false, error: 'الرجاء تسجيل الدخول أولاً' }, 401);
      }
      if (!auth.approved) {
        return json({ ok: false, error: 'الحساب بانتظار موافقة المدير' }, 403);
      }
      const profile = await env.DB.prepare(
        'SELECT username, field_id, secondary_field_id, is_shared, created_at FROM encyclopedia_profiles WHERE username = ?'
      )
        .bind(auth.username)
        .first();
      if (!profile) {
        return json({ ok: true, profile: null, groups: [], items: [], level: getLevelForCount(0), isAdmin: auth.isAdmin });
      }
      const [groupsRes, itemsRes, dailyRow] = await Promise.all([
        env.DB.prepare(
          'SELECT id, field_id, name, sort_order FROM encyclopedia_groups WHERE username = ? ORDER BY sort_order ASC, id ASC'
        )
          .bind(auth.username)
          .all(),
        env.DB.prepare(
          'SELECT id, field_id, group_id, title, photo_key, fields_json, notes, created_at, updated_at FROM encyclopedia_items WHERE username = ? ORDER BY id DESC'
        )
          .bind(auth.username)
          .all(),
        env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM encyclopedia_items WHERE username = ? AND date(created_at, '+3 hours') = date('now', '+3 hours')"
        )
          .bind(auth.username)
          .first()
      ]);
      const items = itemsRes.results || [];
      return json({
        ok: true,
        profile,
        groups: groupsRes.results || [],
        items,
        dailyUsed: Number(dailyRow?.cnt || 0),
        dailyLimit: 2,
        level: getLevelForCount(items.length),
        isAdmin: auth.isAdmin
      });
    }

    if (url.pathname === '/api/encyclopedia/choose-field' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) {
        return json({ ok: false, error: 'غير مصرح' }, 403);
      }
      const body = await request.json().catch(() => ({}));
      const fieldId = String(body.fieldId || '').trim();
      const fieldDef = ENCYCLOPEDIA_FIELDS[fieldId];
      if (!fieldDef) {
        return json({ ok: false, error: 'مجال غير صالح' }, 400);
      }
      const existing = await env.DB.prepare(
        'SELECT username, field_id, secondary_field_id FROM encyclopedia_profiles WHERE username = ?'
      )
        .bind(auth.username)
        .first();

      if (!existing) {
        const stmts = [
          env.DB.prepare('INSERT INTO encyclopedia_profiles (username, field_id) VALUES (?, ?)').bind(auth.username, fieldId)
        ];
        fieldDef.starterGroups.forEach((gName, idx) => {
          stmts.push(
            env.DB.prepare('INSERT INTO encyclopedia_groups (username, field_id, name, sort_order) VALUES (?, ?, ?, ?)')
              .bind(auth.username, fieldId, gName, idx)
          );
        });
        await env.DB.batch(stmts);
        return json({ ok: true, fieldId });
      }

      if (fieldId === existing.field_id || fieldId === existing.secondary_field_id) {
        return json({ ok: false, error: 'هذا المجال مضاف بالفعل في موسوعتك' }, 400);
      }
      const countRow = await env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM encyclopedia_items WHERE username = ?'
      )
        .bind(auth.username)
        .first();
      const totalItems = Number(countRow?.cnt || 0);
      if (totalItems < 30) {
        return json({ ok: false, error: 'اختيارك نهائي حتى تصل إلى مستوى «خبير» (٣٠ بطاقة)' }, 403);
      }
      const stmts = [
        env.DB.prepare(
          'UPDATE encyclopedia_profiles SET secondary_field_id = ?, updated_at = CURRENT_TIMESTAMP WHERE username = ?'
        ).bind(fieldId, auth.username)
      ];
      const existingGroups = await env.DB.prepare(
        'SELECT 1 FROM encyclopedia_groups WHERE username = ? AND field_id = ? LIMIT 1'
      )
        .bind(auth.username, fieldId)
        .first();
      if (!existingGroups) {
        fieldDef.starterGroups.forEach((gName, idx) => {
          stmts.push(
            env.DB.prepare('INSERT INTO encyclopedia_groups (username, field_id, name, sort_order) VALUES (?, ?, ?, ?)')
              .bind(auth.username, fieldId, gName, idx)
          );
        });
      }
      await env.DB.batch(stmts);
      return json({ ok: true, secondaryFieldId: fieldId });
    }

    if (url.pathname === '/api/encyclopedia/share' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) {
        return json({ ok: false, error: 'غير مصرح' }, 403);
      }
      const body = await request.json().catch(() => ({}));
      const isShared = body.isShared ? 1 : 0;
      const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM encyclopedia_items WHERE username = ?')
        .bind(auth.username)
        .first();
      const totalItems = Number(countRow?.cnt || 0);
      if (isShared && totalItems < 15) {
        return json({ ok: false, error: 'تفتح ميزة المشاركة عند الوصول إلى مستوى «باحث» (١٥ بطاقة)' }, 403);
      }
      await env.DB.prepare(
        'UPDATE encyclopedia_profiles SET is_shared = ?, updated_at = CURRENT_TIMESTAMP WHERE username = ?'
      )
        .bind(isShared, auth.username)
        .run();
      return json({ ok: true, isShared: Boolean(isShared) });
    }

    if (url.pathname === '/api/encyclopedia/groups' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const fieldId = String(body.fieldId || '').trim();
      const name = String(body.name || '').trim().slice(0, 60);
      if (!ENCYCLOPEDIA_FIELDS[fieldId] || !name) return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      const maxSort = await env.DB.prepare(
        'SELECT COALESCE(MAX(sort_order), -1) AS m FROM encyclopedia_groups WHERE username = ? AND field_id = ?'
      )
        .bind(auth.username, fieldId)
        .first();
      const res = await env.DB.prepare(
        'INSERT INTO encyclopedia_groups (username, field_id, name, sort_order) VALUES (?, ?, ?, ?)'
      )
        .bind(auth.username, fieldId, name, Number(maxSort?.m ?? -1) + 1)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id });
    }

    if (url.pathname === '/api/encyclopedia/groups' && request.method === 'PATCH') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      const name = String(body.name || '').trim().slice(0, 60);
      if (!Number.isInteger(id) || id < 1 || !name) return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      await env.DB.prepare('UPDATE encyclopedia_groups SET name = ? WHERE id = ? AND username = ?')
        .bind(name, id, auth.username)
        .run();
      return json({ ok: true });
    }

    if (url.pathname === '/api/encyclopedia/groups' && request.method === 'DELETE') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      const { results } = await env.DB.prepare(
        'SELECT photo_key FROM encyclopedia_items WHERE group_id = ? AND username = ?'
      )
        .bind(id, auth.username)
        .all();
      if (env.MEDIA) {
        for (const r of results || []) {
          if (r.photo_key) await env.MEDIA.delete(r.photo_key).catch(() => {});
        }
      }
      await env.DB.batch([
        env.DB.prepare('DELETE FROM encyclopedia_items WHERE group_id = ? AND username = ?').bind(id, auth.username),
        env.DB.prepare('DELETE FROM encyclopedia_groups WHERE id = ? AND username = ?').bind(id, auth.username)
      ]);
      return json({ ok: true });
    }

    if (url.pathname === '/api/encyclopedia/upload-photo' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      if (!env.MEDIA) return json({ ok: false, error: 'خدمة الصور غير مهيأة' }, 500);
      const contentType = request.headers.get('Content-Type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        return json({ ok: false, error: 'يجب رفع ملف صورة فقط' }, 400);
      }
      const buf = await request.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > 2.5 * 1024 * 1024) {
        return json({ ok: false, error: 'حجم الصورة يتجاوز الحد المسموح (2.5 ميجا)' }, 400);
      }
      const ext = contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg';
      const safeUser = encodeURIComponent(auth.username);
      const key = `u/${safeUser}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
      await env.MEDIA.put(key, buf, { httpMetadata: { contentType } });
      return json({ ok: true, photoKey: key });
    }

    if (url.pathname === '/api/encyclopedia/items' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const fieldId = String(body.fieldId || '').trim();
      const groupId = Number(body.groupId);
      const title = String(body.title || '').trim().slice(0, 120);
      const photoKey = body.photoKey ? String(body.photoKey).slice(0, 260) : null;
      const fieldsJson = JSON.stringify(body.fields && typeof body.fields === 'object' ? body.fields : {});
      const notes = String(body.notes || '').trim().slice(0, 1500);
      if (!ENCYCLOPEDIA_FIELDS[fieldId] || !Number.isInteger(groupId) || groupId < 1 || !title) {
        return json({ ok: false, error: 'الرجاء إدخال الاسم واختيار المجموعة' }, 400);
      }
      const dailyRow = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM encyclopedia_items WHERE username = ? AND date(created_at, '+3 hours') = date('now', '+3 hours')"
      )
        .bind(auth.username)
        .first();
      if (Number(dailyRow?.cnt || 0) >= 2) {
        return json({ ok: false, error: 'يمكنك إضافة بطاقتين فقط في اليوم الواحد. عد غداً لإضافة المزيد!', dailyLimitReached: true }, 429);
      }
      const res = await env.DB.prepare(
        'INSERT INTO encyclopedia_items (username, field_id, group_id, title, photo_key, fields_json, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(auth.username, fieldId, groupId, title, photoKey, fieldsJson, notes)
        .run();
      return json({ ok: true, id: res.meta?.last_row_id });
    }

    if (url.pathname === '/api/encyclopedia/items' && request.method === 'PATCH') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      const groupId = Number(body.groupId);
      const title = String(body.title || '').trim().slice(0, 120);
      const photoKey = body.photoKey !== undefined ? (body.photoKey ? String(body.photoKey).slice(0, 260) : null) : undefined;
      const fieldsJson = JSON.stringify(body.fields && typeof body.fields === 'object' ? body.fields : {});
      const notes = String(body.notes || '').trim().slice(0, 1500);
      if (!Number.isInteger(id) || id < 1 || !Number.isInteger(groupId) || groupId < 1 || !title) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      if (photoKey !== undefined) {
        const old = await env.DB.prepare('SELECT photo_key FROM encyclopedia_items WHERE id = ? AND username = ?')
          .bind(id, auth.username)
          .first();
        if (old?.photo_key && old.photo_key !== photoKey && env.MEDIA) {
          await env.MEDIA.delete(old.photo_key).catch(() => {});
        }
        await env.DB.prepare(
          'UPDATE encyclopedia_items SET group_id = ?, title = ?, photo_key = ?, fields_json = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND username = ?'
        )
          .bind(groupId, title, photoKey, fieldsJson, notes, id, auth.username)
          .run();
      } else {
        await env.DB.prepare(
          'UPDATE encyclopedia_items SET group_id = ?, title = ?, fields_json = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND username = ?'
        )
          .bind(groupId, title, fieldsJson, notes, id, auth.username)
          .run();
      }
      return json({ ok: true });
    }

    if (url.pathname === '/api/encyclopedia/items' && request.method === 'DELETE') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.username || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const body = await request.json().catch(() => ({}));
      const id = Number(body.id);
      if (!Number.isInteger(id) || id < 1) return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      const old = await env.DB.prepare('SELECT photo_key FROM encyclopedia_items WHERE id = ? AND username = ?')
        .bind(id, auth.username)
        .first();
      if (old?.photo_key && env.MEDIA) {
        await env.MEDIA.delete(old.photo_key).catch(() => {});
      }
      await env.DB.prepare('DELETE FROM encyclopedia_items WHERE id = ? AND username = ?')
        .bind(id, auth.username)
        .run();
      return json({ ok: true });
    }

    if (url.pathname === '/api/encyclopedia/browse' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const sql = auth.isAdmin
        ? `SELECT p.username, p.field_id, p.secondary_field_id, p.is_shared,
             (SELECT COUNT(*) FROM encyclopedia_items i WHERE i.username = p.username) AS item_count
           FROM encyclopedia_profiles p
           ORDER BY item_count DESC, p.updated_at DESC`
        : `SELECT p.username, p.field_id, p.secondary_field_id, p.is_shared,
             (SELECT COUNT(*) FROM encyclopedia_items i WHERE i.username = p.username) AS item_count
           FROM encyclopedia_profiles p
           WHERE p.is_shared = 1 OR p.username = ?
           ORDER BY item_count DESC, p.updated_at DESC`;
      const { results } = auth.isAdmin
        ? await env.DB.prepare(sql).all()
        : await env.DB.prepare(sql).bind(auth.username || '').all();
      return json({
        ok: true,
        isAdmin: auth.isAdmin,
        profiles: (results || []).map(r => ({
          ...r,
          level: getLevelForCount(Number(r.item_count || 0))
        }))
      });
    }

    if (url.pathname === '/api/encyclopedia/view' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.ok || !auth.approved) return json({ ok: false, error: 'غير مصرح' }, 403);
      const target = normalizeUsername(url.searchParams.get('target'));
      if (!target) return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      const profile = await env.DB.prepare(
        'SELECT username, field_id, secondary_field_id, is_shared FROM encyclopedia_profiles WHERE LOWER(username) = LOWER(?)'
      )
        .bind(target)
        .first();
      if (!profile) return json({ ok: false, error: 'الموسوعة غير موجودة' }, 404);
      if (!auth.isAdmin && !profile.is_shared && profile.username !== auth.username) {
        return json({ ok: false, error: 'هذه الموسوعة خاصة' }, 403);
      }
      const [groupsRes, itemsRes] = await Promise.all([
        env.DB.prepare(
          'SELECT id, field_id, name, sort_order FROM encyclopedia_groups WHERE username = ? ORDER BY sort_order ASC, id ASC'
        )
          .bind(profile.username)
          .all(),
        env.DB.prepare(
          'SELECT id, field_id, group_id, title, photo_key, fields_json, notes, created_at FROM encyclopedia_items WHERE username = ? ORDER BY id DESC'
        )
          .bind(profile.username)
          .all()
      ]);
      const items = itemsRes.results || [];
      return json({
        ok: true,
        profile,
        groups: groupsRes.results || [],
        items,
        level: getLevelForCount(items.length)
      });
    }

    if (url.pathname === '/api/enrichment' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) return json({ ok: false, error: 'متاح للمدير فقط' }, 403);
      const pub = String(url.searchParams.get('pub') || '').trim();
      const issueNum = Number(url.searchParams.get('issue') || '1');
      if (!ALLOWED_PUBS.has(pub) || !Number.isInteger(issueNum) || issueNum < 1) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS article_enrichments (pub TEXT NOT NULL, issue_num INTEGER NOT NULL, article TEXT NOT NULL, title TEXT, body TEXT, images_json TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (pub, issue_num, article))'
      ).run();
      const { results } = await env.DB.prepare(
        'SELECT article, title, body, images_json, updated_at FROM article_enrichments WHERE pub = ? AND issue_num = ?'
      ).bind(pub, issueNum).all();
      return json({ ok: true, items: results || [] });
    }

    if (url.pathname === '/api/enrichment' && request.method === 'POST') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) return json({ ok: false, error: 'متاح للمدير فقط' }, 403);
      const body = await request.json().catch(() => ({}));
      const pub = String(body.pub || '').trim();
      const issueNum = Number(body.issue || 1);
      const article = String(body.article || '').trim().slice(0, 120);
      const title = String(body.title || '').trim().slice(0, 200);
      const text = String(body.body || '').trim().slice(0, 20000);
      const images = Array.isArray(body.images) ? body.images.map(u => String(u).trim()).filter(Boolean).slice(0, 12) : [];
      if (!ALLOWED_PUBS.has(pub) || !Number.isInteger(issueNum) || issueNum < 1 || !article) {
        return json({ ok: false, error: 'بيانات غير صالحة' }, 400);
      }
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS article_enrichments (pub TEXT NOT NULL, issue_num INTEGER NOT NULL, article TEXT NOT NULL, title TEXT, body TEXT, images_json TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (pub, issue_num, article))'
      ).run();
      if (!title && !text && !images.length) {
        await env.DB.prepare('DELETE FROM article_enrichments WHERE pub = ? AND issue_num = ? AND article = ?')
          .bind(pub, issueNum, article).run();
        return json({ ok: true, deleted: true });
      }
      await env.DB.prepare(
        `INSERT INTO article_enrichments (pub, issue_num, article, title, body, images_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(pub, issue_num, article) DO UPDATE SET
           title = excluded.title, body = excluded.body, images_json = excluded.images_json, updated_at = CURRENT_TIMESTAMP`
      ).bind(pub, issueNum, article, title, text, JSON.stringify(images)).run();
      return json({ ok: true });
    }

    if (url.pathname === '/api/sa/index' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه المجلة متاحة للمدير فقط' }, 403);
      }
      const res = await env.ASSETS.fetch(new Request(new URL('/archive/sa/index.json', url).toString()));
      if (!res.ok) return json({ ok: false, error: 'تعذر تحميل فهرس الأعداد' }, 404);
      const data = await res.json();
      return json({ ok: true, issues: data.issues || [] });
    }

    if (url.pathname === '/api/sa/issue' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه المجلة متاحة للمدير فقط' }, 403);
      }
      const id = String(url.searchParams.get('id') || '001').replace(/[^0-9]/g, '').padStart(3, '0');
      if (!id) return json({ ok: false, error: 'رقم العدد غير صالح' }, 400);
      const [metaRes, textRes] = await Promise.all([
        env.ASSETS.fetch(new Request(new URL(`/archive/sa/${id}.json`, url).toString())),
        env.ASSETS.fetch(new Request(new URL(`/archive/sa/${id}-text.json`, url).toString()))
      ]);
      if (!metaRes.ok || !textRes.ok) {
        return json({ ok: false, error: 'تعذر العثور على العدد المطلوب' }, 404);
      }
      const [issue, rows] = await Promise.all([metaRes.json(), textRes.json()]);
      return json({ ok: true, issue, rows });
    }

    if (url.pathname.startsWith('/archive/sa/') && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه المجلة متاحة للمدير فقط' }, 403);
      }
      return env.ASSETS.fetch(request);
    }

    if (url.pathname === '/api/rep/index' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه الصحيفة متاحة للمدير فقط' }, 403);
      }
      const res = await env.ASSETS.fetch(new Request(new URL('/archive/rep/index.json', url).toString()));
      if (!res.ok) return json({ ok: false, error: 'تعذر تحميل فهرس الأعداد' }, 404);
      const data = await res.json();
      return json({ ok: true, issues: data.issues || [] });
    }

    if (url.pathname === '/api/rep/issue' && request.method === 'GET') {
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه الصحيفة متاحة للمدير فقط' }, 403);
      }
      const id = String(url.searchParams.get('id') || '001').replace(/[^0-9]/g, '').padStart(3, '0');
      if (!id) return json({ ok: false, error: 'رقم العدد غير صالح' }, 400);
      const [metaRes, textRes] = await Promise.all([
        env.ASSETS.fetch(new Request(new URL(`/archive/rep/${id}.json`, url).toString())),
        env.ASSETS.fetch(new Request(new URL(`/archive/rep/${id}-text.json`, url).toString()))
      ]);
      if (!metaRes.ok || !textRes.ok) {
        return json({ ok: false, error: 'تعذر العثور على العدد المطلوب' }, 404);
      }
      const [issue, rows] = await Promise.all([metaRes.json(), textRes.json()]);
      return json({ ok: true, issue, rows });
    }

    if (url.pathname.startsWith('/mechanics/projects/')) {
      const admin = await verifyAdminAccount(request, env);
      if (!admin.ok) {
        return new Response('متاح لحساب المدير فقط', {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
        });
      }
    }

    if (/^\/(mechanics|electricity)\/projects\/[^/]+\/index\.wasm$/i.test(url.pathname) && (request.method === 'GET' || request.method === 'HEAD')) {
      if (!env.MEDIA) return new Response('Not found', { status: 404 });
      const obj = request.method === 'HEAD'
        ? await env.MEDIA.head('mechanics/index.wasm')
        : await env.MEDIA.get('mechanics/index.wasm');
      if (!obj) return new Response('Not found', { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('Content-Type', 'application/wasm');
      if (typeof obj.size === 'number') headers.set('Content-Length', String(obj.size));
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(request.method === 'HEAD' ? null : obj.body, { headers });
    }

    if (url.pathname.startsWith('/archive/rep/') && request.method === 'GET') {
      if (/^\/archive\/rep\/\d+\/ency_[^/]+\.(webp|svg|png|jpe?g)$/i.test(url.pathname)) {
        return env.ASSETS.fetch(request);
      }
      const auth = await getEncyclopediaAuth(request, env);
      if (!auth.isAdmin) {
        return json({ ok: false, error: 'هذه الصحيفة متاحة للمدير فقط' }, 403);
      }
      return env.ASSETS.fetch(request);
    }

    return env.ASSETS.fetch(request);
  }
};
