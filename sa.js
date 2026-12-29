const byId = id => document.getElementById(id);
const arabic = new Intl.NumberFormat('ar-EG');
const formatDate = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

let currentIssue = null;
let currentRows = [];
let currentPageIdx = 0;
let original = false;
let currentObjectUrl = null;
let saProgressMap = {};
let issueListMeta = [];
let enrichMap = {};
let activeArticleKey = null;

function getStoredAdminPin() {
  const lsPin = localStorage.getItem('waraq_admin_pin') || '';
  const exp = Number(localStorage.getItem('waraq_admin_pin_exp') || '0');
  if (lsPin && exp > Date.now()) return lsPin;
  if (lsPin) {
    localStorage.removeItem('waraq_admin_pin');
    localStorage.removeItem('waraq_admin_pin_exp');
    sessionStorage.removeItem('waraq_admin_pin');
    return '';
  }
  return sessionStorage.getItem('waraq_admin_pin') || '';
}

function getCreds() {
  return {
    user: localStorage.getItem('waraq_user') || '',
    pin: localStorage.getItem('waraq_user_pin') || '',
    adminPin: getStoredAdminPin()
  };
}

function authHeaders(extra = {}) {
  const h = { ...extra };
  const { user, pin, adminPin } = getCreds();
  if (user && pin) {
    h['X-User-Name'] = encodeURIComponent(user);
    h['X-User-Pin'] = pin;
  }
  if (adminPin) h['X-Admin-Pin'] = adminPin;
  return h;
}

function updateUserHeader() {
  const { user } = getCreds();
  const badge = byId('saUserBadge');
  const logoutBtn = byId('saLogoutBtn');
  if (user) {
    badge.textContent = '⭐ ' + user;
    badge.hidden = false;
    logoutBtn.hidden = false;
  } else {
    badge.hidden = true;
    logoutBtn.hidden = true;
  }
}

function showGate(msg = '') {
  byId('saMain').hidden = true;
  byId('saTools').hidden = true;
  byId('authGate').hidden = false;
  const err = byId('saAuthError');
  err.textContent = msg;
  err.hidden = !msg;
}

function showReader() {
  byId('authGate').hidden = true;
  byId('saMain').hidden = false;
  byId('saTools').hidden = false;
  updateUserHeader();
}

const dialog = byId('articleDialog');
const compare = byId('compare');
const copyBtn = byId('copyArticle');
const copyIconSvg = copyBtn ? copyBtn.innerHTML : '';
compare.onclick = () => {
  byId('englishText').hidden = !byId('englishText').hidden;
  compare.textContent = byId('englishText').hidden ? 'مقارنة النص الإنجليزي' : 'إخفاء النص الإنجليزي';
};
byId('close').onclick = () => dialog.close();
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});
if (copyBtn) {
  let copyTimer = null;
  copyBtn.onclick = async () => {
    const ar = byId('arabicText').textContent || '';
    const enEl = byId('englishText');
    const textToCopy = !enEl.hidden && enEl.textContent ? `${ar}\n\n---\n\n${enEl.textContent}` : ar;
    let ok = false;
    try {
      await navigator.clipboard.writeText(textToCopy);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
    }
    if (ok) {
      copyBtn.classList.add('is-copied');
      copyBtn.textContent = '✓';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        copyBtn.innerHTML = copyIconSvg;
      }, 1500);
    }
  };
}

async function removeEnrichmentImage(articleKey, imgUrl) {
  if (!currentIssue || !articleKey || !imgUrl) return;
  const item = enrichMap[articleKey];
  if (!item) return;
  const escRe = imgUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nextBody = (item.body || '')
    .replace(new RegExp(`!?\\[[^\\]]*\\]\\(${escRe}(?:\\s+"[^"]*")?\\)`, 'g'), '')
    .replace(new RegExp(`<img\\b[^>]*\\bsrc=["']${escRe}["'][^>]*>`, 'gi'), '')
    .replace(new RegExp(escRe, 'g'), '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const nextImages = (item.images || []).filter(u => u !== imgUrl);
  try {
    const res = await fetch('/api/enrichment', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        pub: 'sa',
        issue: currentIssue.number,
        article: articleKey,
        title: item.title || '',
        body: nextBody,
        images: nextImages
      })
    });
    if (res.ok) {
      enrichMap[articleKey] = { title: item.title || '', body: nextBody, images: nextImages };
      renderEnrichment(articleKey);
    }
  } catch {}
}

function renderEnrichment(articleKey) {
  const sec = byId('articleExtra');
  const form = byId('enrichForm');
  if (form) form.hidden = true;
  if (!sec) return;
  const item = enrichMap[articleKey];
  if (!item || (!item.title && !item.body && !(item.images && item.images.length))) {
    sec.hidden = true;
    sec.replaceChildren();
    return;
  }
  sec.hidden = false;
  sec.replaceChildren();
  const head = document.createElement('div');
  head.className = 'article-extra-head';
  const h3 = document.createElement('h3');
  h3.textContent = item.title || '✨ إثراء موسوعي';
  head.append(h3);
  sec.append(head);
  if (item.body) {
    const body = document.createElement('div');
    body.className = 'article-extra-body';
    if (window.renderRichEnrichment) {
      window.renderRichEnrichment(body, item.body, {
        onRemoveImage: url => removeEnrichmentImage(articleKey, url)
      });
    } else {
      body.textContent = item.body;
    }
    sec.append(body);
  }
  if (Array.isArray(item.images) && item.images.length) {
    const gal = document.createElement('div');
    gal.className = 'article-extra-gallery';
    for (const url of item.images) {
      const wrap = document.createElement('div');
      wrap.className = 'gal-item';
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      const img = document.createElement('img');
      img.src = url;
      img.alt = item.title || 'صورة توضيحية';
      img.loading = 'lazy';
      a.append(img);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'fig-del-btn';
      del.title = 'حذف الصورة';
      del.setAttribute('aria-label', 'حذف الصورة');
      del.textContent = '✕';
      del.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        removeEnrichmentImage(articleKey, url);
      };
      wrap.append(a, del);
      gal.append(wrap);
    }
    sec.append(gal);
  }
}

async function loadEnrichments(issueNum) {
  enrichMap = {};
  try {
    const res = await fetch(`/api/enrichment?pub=sa&issue=${encodeURIComponent(issueNum)}`, { headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      for (const r of data.items || []) {
        let imgs = [];
        try { imgs = JSON.parse(r.images_json || '[]'); } catch {}
        enrichMap[r.article] = { title: r.title || '', body: r.body || '', images: Array.isArray(imgs) ? imgs : [] };
      }
    }
  } catch {}
}

if (byId('enrichBtn')) {
  byId('enrichBtn').onclick = () => {
    const form = byId('enrichForm');
    if (!form || !activeArticleKey) return;
    const cur = enrichMap[activeArticleKey] || { title: '', body: '', images: [] };
    byId('enrichTitle').value = cur.title;
    byId('enrichBody').value = cur.body;
    byId('enrichImgs').value = (cur.images || []).join(', ');
    form.hidden = !form.hidden;
  };
}
if (byId('enrichCancel')) {
  byId('enrichCancel').onclick = () => { byId('enrichForm').hidden = true; };
}
if (byId('enrichFile')) {
  byId('enrichFile').onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await fetch('/api/encyclopedia/upload-photo', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': file.type || 'image/jpeg' }),
        body: file
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.photoKey) {
        const url = `/api/encyclopedia/photo/${encodeURIComponent(data.photoKey)}`;
        const inp = byId('enrichImgs');
        inp.value = inp.value.trim() ? `${inp.value.trim()}, ${url}` : url;
      }
    } catch {}
    e.target.value = '';
  };
}
if (byId('enrichForm')) {
  byId('enrichForm').onsubmit = async e => {
    e.preventDefault();
    if (!currentIssue || !activeArticleKey) return;
    const btn = byId('enrichSave');
    btn.disabled = true;
    try {
      const title = byId('enrichTitle').value.trim();
      const body = byId('enrichBody').value.trim();
      const images = byId('enrichImgs').value
        .split(/[\n,]+/)
        .map(s => s.trim().replace(/^!?\[[^\]]*\]\(([^)]+)\)$/, '$1').trim())
        .filter(Boolean);
      const res = await fetch('/api/enrichment', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ pub: 'sa', issue: currentIssue.number, article: activeArticleKey, title, body, images })
      });
      if (res.ok) {
        enrichMap[activeArticleKey] = { title, body, images };
        renderEnrichment(activeArticleKey);
      }
    } finally {
      btn.disabled = false;
    }
  };
}

function openArticle(row) {
  activeArticleKey = row.article;
  const parts = currentRows.filter(part => part.page === row.page && part.article === row.article);
  byId('arabicText').textContent = parts.map(part => part.ar).join('\n');
  byId('englishText').textContent = parts.map(part => part.en).join('\n');
  byId('englishText').hidden = true;
  compare.textContent = 'مقارنة النص الإنجليزي';
  renderEnrichment(row.article);
  dialog.showModal();
  const box = dialog.querySelector('.dialogBox');
  if (box) box.scrollTop = 0;
}

let frame;
function fitText() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const edition = byId('edition');
    if (edition.hidden) return;
    const sheetW = byId('sheet').clientWidth;
    if (!sheetW) return;
    for (const region of byId('regions').children) {
      let low = 0.18, high = Math.min(3, region.clientHeight / sheetW * 100);
      for (let i = 0; i < 9; i++) {
        const mid = (low + high) / 2;
        region.style.fontSize = mid + 'cqw';
        if (region.scrollHeight > region.clientHeight || region.scrollWidth > region.clientWidth) high = mid;
        else low = mid;
      }
      region.style.fontSize = low + 'cqw';
    }
  });
}

new ResizeObserver(fitText).observe(byId('sheet'));

async function loadProgressFromServer() {
  const { user, pin } = getCreds();
  if (!user || !pin) return;
  try {
    const res = await fetch(`/api/progress?user=${encodeURIComponent(user)}&_t=${Date.now()}`, {
      headers: { 'X-User-Pin': pin }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return;
    saProgressMap = {};
    for (const r of data.progress || []) {
      if (r.pub !== 'sa') continue;
      let visited = [];
      try { visited = JSON.parse(r.visited_pages || '[]'); } catch {}
      saProgressMap[Number(r.issue_num)] = {
        pageIndex: Number(r.page_index) || 0,
        visited: Array.isArray(visited) ? visited : [],
        completed: Boolean(r.is_completed),
        completedAt: r.completed_at || null
      };
    }
    refreshIssueLabels();
  } catch {}
}

function refreshIssueLabels() {
  const sel = byId('issue');
  if (!sel || !issueListMeta.length) return;
  const val = sel.value;
  sel.replaceChildren();
  for (const item of issueListMeta) {
    const rec = saProgressMap[Number(item.number)];
    const prefix = rec?.completed ? '✓ ' : '';
    sel.add(new Option(prefix + (item.label || item.id), item.id));
  }
  if (val && [...sel.options].some(o => o.value === val)) sel.value = val;
}

function updateProgressUI(issueNum, pageIndex, totalPages) {
  const badge = byId('progressBadge');
  const bar = byId('saProgress');
  if (bar && totalPages > 0) {
    bar.style.width = `${((pageIndex + 1) / totalPages) * 100}%`;
  }
  const rec = saProgressMap[issueNum];
  if (!badge || !rec) {
    if (badge) badge.hidden = true;
    return;
  }
  badge.hidden = false;
  if (rec.completed) {
    badge.className = 'progress-badge is-done';
    badge.textContent = '✓ مكتمل';
  } else {
    badge.className = 'progress-badge';
    badge.textContent = `تقدّمك: ${arabic.format(rec.visited.length)} / ${arabic.format(totalPages)}`;
  }
}

async function recordPageProgress(issueNum, pageIndex, totalPages) {
  const rec = saProgressMap[issueNum] || { pageIndex: 0, visited: [], completed: false, completedAt: null };
  const visitedSet = new Set(rec.visited);
  visitedSet.add(pageIndex);
  rec.visited = Array.from(visitedSet).sort((a, b) => a - b);
  rec.pageIndex = pageIndex;
  if (!rec.completed && totalPages > 0 && rec.visited.length >= totalPages) {
    rec.completed = true;
    rec.completedAt = rec.completedAt || new Date().toISOString();
    refreshIssueLabels();
  }
  saProgressMap[issueNum] = rec;
  updateProgressUI(issueNum, pageIndex, totalPages);

  const { user, pin } = getCreds();
  if (!user || !pin) return;
  try {
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Pin': pin },
      body: JSON.stringify({
        username: user,
        pin,
        pub: 'sa',
        issue: issueNum,
        pageIndex,
        visitedPages: rec.visited,
        isCompleted: rec.completed,
        completedAt: rec.completedAt
      })
    });
  } catch {}
}

async function loadScanImage(url, altText) {
  const scan = byId('scan');
  scan.alt = altText;
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) return;
  const blob = await res.blob();
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = URL.createObjectURL(blob);
  scan.src = currentObjectUrl;
}

function render() {
  if (!currentIssue) return;
  const edition = byId('edition'), mode = byId('mode');
  const total = currentIssue.pages.length;
  const index = Math.max(0, Math.min(currentPageIdx, total - 1));
  currentPageIdx = index;

  byId('prevPage').disabled = index <= 0;
  byId('nextPage').disabled = index >= total - 1;
  byId('pageInfo').textContent = `${arabic.format(index + 1)} / ${arabic.format(total)}`;

  loadScanImage(
    currentIssue.pages[index],
    'مسح الصفحة ' + arabic.format(index + 1) + ' من العدد ' + arabic.format(currentIssue.number)
  );

  edition.hidden = original;
  byId('mast').hidden = index !== 0;
  mode.setAttribute('aria-pressed', String(original));
  mode.classList.toggle('is-active', original);
  const modeLabel = original ? 'عرض الترجمة العربية' : 'عرض الأصل';
  mode.title = modeLabel;
  mode.setAttribute('aria-label', modeLabel);
  byId('note').textContent = original ? 'الصفحة الأصلية' : 'اضغط على النص لقراءته بحجم مريح';
  const wsBase = currentIssue.wikisourceBase || ('https://en.wikisource.org/wiki/Page:Scientific_American_-_Series_1_-_Volume_001_-_Issue_' + String(currentIssue.number).padStart(2, '0') + '.pdf/');
  byId('transcript').href = wsBase + (index + 1);
  const container = byId('regions');
  container.replaceChildren();
  const pageRows = currentRows.filter(r => r.page === index + 1);
  const articleTotals = {};
  for (const r of pageRows) {
    articleTotals[r.article] = (articleTotals[r.article] || 0) + 1;
  }
  const articleSeen = {};
  const setLinked = (art, on) => {
    for (const el of container.children) {
      if (el.dataset.article === art) el.classList.toggle('is-linked', on);
    }
  };
  for (const row of pageRows) {
    const button = document.createElement('button');
    button.className = 'region';
    button.dataset.article = row.article;
    const [x, y, right, bottom] = row.rect;
    Object.assign(button.style, {
      left: x / 604 * 100 + '%',
      top: y / 826 * 100 + '%',
      width: (right - x) / 604 * 100 + '%',
      height: (bottom - y) / 826 * 100 + '%'
    });
    const text = document.createElement('span');
    const totalParts = articleTotals[row.article];
    if (totalParts > 1) {
      articleSeen[row.article] = (articleSeen[row.article] || 0) + 1;
      const badge = document.createElement('em');
      badge.className = 'part-num';
      badge.textContent = `${arabic.format(articleSeen[row.article])}/${arabic.format(totalParts)}`;
      text.append(badge);
      button.onmouseenter = () => setLinked(row.article, true);
      button.onmouseleave = () => setLinked(row.article, false);
      button.onfocus = () => setLinked(row.article, true);
      button.onblur = () => setLinked(row.article, false);
    }
    const firstBreak = row.ar.search(/\n| — /);
    if (firstBreak > 0 && firstBreak < 70) {
      const heading = document.createElement('strong');
      heading.textContent = row.ar.slice(0, firstBreak);
      text.append(heading, document.createTextNode(row.ar.slice(firstBreak)));
    } else {
      text.append(document.createTextNode(row.ar));
    }
    button.append(text);
    button.setAttribute('aria-label', 'قراءة ' + row.ar.slice(0, 70));
    button.onclick = () => openArticle(row);
    container.append(button);
  }
  recordPageProgress(currentIssue.number, index, total);
  fitText();
}

async function openIssue(issueId) {
  const response = await fetch(`/api/sa/issue?id=${encodeURIComponent(issueId)}`, { headers: authHeaders() });
  if (response.status === 401 || response.status === 403) {
    showGate();
    return;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error();

  showReader();
  currentIssue = data.issue;
  currentRows = data.rows || [];
  await loadEnrichments(currentIssue.number);
  const savedIdx = saProgressMap[currentIssue.number]?.pageIndex || 0;
  currentPageIdx = savedIdx >= 0 && savedIdx < currentIssue.pages.length ? savedIdx : 0;

  document.querySelector('h1').textContent = currentIssue.title;
  byId('english').textContent = currentIssue.english;
  byId('volume').textContent = 'المجلد ' + arabic.format(currentIssue.volume);
  byId('number').textContent = 'العدد ' + arabic.format(currentIssue.number);
  const date = document.querySelector('time');
  date.dateTime = currentIssue.date;
  date.textContent = currentIssue.city + '، ' + formatDate.format(new Date(currentIssue.date + 'T00:00:00Z'));
  byId('source').href = currentIssue.source;

  render();
}

byId('scan').onload = fitText;
byId('prevPage').onclick = () => {
  if (currentPageIdx > 0) {
    currentPageIdx--;
    render();
  }
};
byId('nextPage').onclick = () => {
  if (currentIssue && currentPageIdx < currentIssue.pages.length - 1) {
    currentPageIdx++;
    render();
  }
};

document.addEventListener('keydown', e => {
  if (dialog.open || byId('saMain').hidden) return;
  if (e.key === 'ArrowRight') byId('prevPage').click();
  else if (e.key === 'ArrowLeft') byId('nextPage').click();
});

byId('mode').onclick = () => { original = !original; render(); };
byId('zoom').onclick = () => {
  const large = byId('sheet').classList.toggle('large');
  byId('zoom').setAttribute('aria-pressed', String(large));
  byId('zoom').textContent = large ? 'ملاءمة الصفحة' : 'تكبير';
};

const issueSel = byId('issue');
issueSel.onchange = () => openIssue(issueSel.value).catch(() => {
  byId('note').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة.';
});

async function loadIssueIndex() {
  await loadProgressFromServer();
  const res = await fetch('/api/sa/index', { headers: authHeaders() });
  if (res.status === 401 || res.status === 403) {
    showGate();
    return false;
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok && data.ok && Array.isArray(data.issues) && data.issues.length) {
    issueListMeta = data.issues;
    refreshIssueLabels();
  }
  await openIssue(issueSel.value || '001');
  return true;
}

byId('saLogoutBtn').onclick = () => {
  localStorage.removeItem('waraq_user');
  localStorage.removeItem('waraq_user_pin');
  localStorage.removeItem('waraq_user_role');
  localStorage.removeItem('waraq_user_approved');
  localStorage.removeItem('waraq_last_activity_at');
  localStorage.removeItem('waraq_admin_pin');
  localStorage.removeItem('waraq_admin_pin_exp');
  sessionStorage.removeItem('waraq_admin_pin');
  fetch('/api/logout', { method: 'POST' }).catch(() => {});
  saProgressMap = {};
  showGate();
};

byId('saLoginForm').onsubmit = async e => {
  e.preventDefault();
  const btn = byId('saLoginBtn');
  const err = byId('saAuthError');
  err.hidden = true;
  btn.disabled = true;
  btn.textContent = 'جاري التحقق…';
  try {
    const username = byId('saUser').value.trim();
    const pin = byId('saPin').value.trim();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pin })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      showGate(data.error || 'بيانات الدخول غير صحيحة.');
      return;
    }
    if (data.role !== 'admin') {
      showGate('هذه المجلة متاحة لحسابات المدير فقط.');
      return;
    }
    localStorage.setItem('waraq_user', data.username || username);
    localStorage.setItem('waraq_user_pin', pin);
    localStorage.setItem('waraq_user_role', 'admin');
    localStorage.setItem('waraq_user_approved', '1');
    await loadIssueIndex();
  } catch {
    showGate('تعذّر الاتصال بالخادم.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'دخول';
  }
};

loadIssueIndex().catch(() => {
  byId('note').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة.';
});
