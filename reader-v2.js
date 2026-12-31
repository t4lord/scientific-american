'use strict';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const el = id => document.getElementById(id);
const scan = el('scan');
const scanLeft = el('scan-left');
const viewport = el('viewport');
const mark = el('highlight');
const numbers = new Intl.NumberFormat('ar');

function resolveImageUrl(src) {
  return src;
}

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function getStoredAdminPin() {
  try {
    const lsPin = localStorage.getItem('waraq_admin_pin') || '';
    const exp = Number(localStorage.getItem('waraq_admin_pin_exp') || '0');
    if (lsPin && exp > Date.now()) return lsPin;
    if (lsPin) {
      localStorage.removeItem('waraq_admin_pin');
      localStorage.removeItem('waraq_admin_pin_exp');
      sessionStorage.removeItem('waraq_admin_pin');
      return '';
    }
    const ssPin = sessionStorage.getItem('waraq_admin_pin') || '';
    if (ssPin) {
      setStoredAdminPin(ssPin);
      return ssPin;
    }
  } catch {}
  return '';
}

function setStoredAdminPin(pin) {
  try {
    if (!pin) return clearStoredAdminPin();
    localStorage.setItem('waraq_admin_pin', pin);
    localStorage.setItem('waraq_admin_pin_exp', String(Date.now() + ADMIN_SESSION_TTL_MS));
    sessionStorage.setItem('waraq_admin_pin', pin);
  } catch {}
}

function clearStoredAdminPin() {
  try {
    localStorage.removeItem('waraq_admin_pin');
    localStorage.removeItem('waraq_admin_pin_exp');
    sessionStorage.removeItem('waraq_admin_pin');
  } catch {}
}

let issue = null;
let current = 0;
let currentPub = 'qafilah';
let currentIssueNum = 1;
let adminPin = getStoredAdminPin();
let currentUser = localStorage.getItem('waraq_user') || '';
let currentUserPin = localStorage.getItem('waraq_user_pin') || '';
let currentUserRole = localStorage.getItem('waraq_user_role') || 'user';
let currentUserApproved = localStorage.getItem('waraq_user_approved') === '1';
const IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000;
const savedLastActivity = Number(localStorage.getItem('waraq_last_activity_at') || '0');
if (currentUser && (!/^\d{4}$/.test(currentUserPin) || (savedLastActivity && Date.now() - savedLastActivity >= IDLE_TIMEOUT_MS))) {
  currentUser = '';
  currentUserPin = '';
  currentUserRole = 'user';
  currentUserApproved = false;
  localStorage.removeItem('waraq_user');
  localStorage.removeItem('waraq_user_pin');
  localStorage.removeItem('waraq_user_role');
  localStorage.removeItem('waraq_user_approved');
  localStorage.removeItem('waraq_last_activity_at');
}
let userProgress = {};
let saveProgressTimer = null;
let allUsers = [];
let idleTimer = null;
let lastActivityAt = savedLastActivity || Date.now();
if (currentUser) {
  try { localStorage.setItem('waraq_last_activity_at', String(lastActivityAt)); } catch {}
}
let idleLoggedOut = false;
let zoomedIn = false;
let adminEditMode = false;
let lensActive = false;
let spreadPref = localStorage.getItem('waraq_spread') !== '0';

function isSpreadActive() {
  return Boolean(scanLeft) && spreadPref && (
    window.innerWidth >= 900 ||
    (window.innerWidth >= 700 && window.innerWidth > window.innerHeight)
  );
}

function getSpreadPair(index) {
  if (!issue || !issue.sections.length) return { right: 0, left: -1 };
  const total = issue.sections.length;
  const clamped = Math.max(0, Math.min(index, total - 1));
  if (!isSpreadActive() || total <= 1 || clamped === 0) {
    return { right: clamped, left: -1 };
  }
  const right = clamped % 2 === 1 ? clamped : clamped - 1;
  const left = right + 1 < total ? right + 1 : -1;
  return { right, left };
}

function syncSpreadLayoutClass() {
  const readerEl = document.querySelector('.reader');
  if (readerEl) readerEl.classList.toggle('is-spread', isSpreadActive());
}

function updateSpreadButton() {
  syncSpreadLayoutClass();
  const btn = el('spread-toggle');
  if (!btn) return;
  const active = isSpreadActive();
  btn.setAttribute('aria-pressed', String(active));
  btn.textContent = active ? '📖 صفحتان' : '📄 صفحة واحدة';
}
const LENS_ZOOM = 2.5;
const LENS_W = 320;
const LENS_H = 200;
let request = 0;
let wheelSum = 0;
let lastWheel = 0;
let consumed = false;
let lastStep = 0;
let pinchZoom = 1;
let panX = 0;
let panY = 0;
let pinchStartDist = 0;
let pinchStartZoom = 1;
let pinchMidX = 0;
let pinchMidY = 0;
let panStartX = 0;
let panStartY = 0;
let panBaseX = 0;
let panBaseY = 0;
let isPanning = false;

const MARK_ANCHOR = 0.3;
const mini = document.createElement('div');
mini.id = 'minimap';
mini.hidden = true;
mini.setAttribute('aria-hidden', 'true');
mini.innerHTML = '<img alt="" draggable="false"><div class="view"></div><div class="dot"></div>';
const miniImg = mini.querySelector('img');
const miniView = mini.querySelector('.view');
const miniDot = mini.querySelector('.dot');
const progress = document.createElement('div');
progress.id = 'progress';
viewport.append(mini, progress);

function pulse() {
  if (!mark || mark.hidden) return;
  mark.classList.remove('pulse');
  void mark.offsetWidth;
  mark.classList.add('pulse');
}

function frame() {
  if (!issue || !scan.complete || !scan.naturalWidth) return;
  const pair = getSpreadPair(current);
  const section = issue.sections[pair.right] || issue.sections[current];
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const imageW = scan.naturalWidth;
  const imageH = scan.naturalHeight;
  const showDual = pair.left >= 0 && scanLeft && !scanLeft.hidden && scanLeft.complete && scanLeft.naturalWidth;

  if (showDual) {
    const leftW = scanLeft.naturalWidth;
    const leftH = scanLeft.naturalHeight;
    const gap = 2;
    const maxH = Math.max(imageH, leftH);
    const fitScale = Math.min((w - 8) / (imageW + leftW + gap), (h - 8) / maxH);
    const scale = fitScale * pinchZoom;
    const totalW = (imageW + leftW) * scale + gap;
    const startX = (w - totalW) / 2;
    const leftX = startX;
    const leftY = (h - leftH * scale) / 2;
    const rightX = startX + leftW * scale + gap;
    const rightY = (h - imageH * scale) / 2;

    const tfRight = 'translate(' + rightX + 'px,' + rightY + 'px) scale(' + scale + ')';
    const tfLeft = 'translate(' + leftX + 'px,' + leftY + 'px) scale(' + scale + ')';
    scan.style.webkitTransform = tfRight;
    scan.style.transform = tfRight;
    scanLeft.style.webkitTransform = tfLeft;
    scanLeft.style.transform = tfLeft;
    if (mark) mark.hidden = true;
    mini.hidden = true;
    return;
  }

  const fitScale = Math.min(w / imageW, h / imageH);
  const scale = fitScale * pinchZoom;

  function offset(size, imageSize, center, anchor) {
    const extent = imageSize * scale;
    if (extent <= size) return (size - extent) / 2;
    return Math.min(
      0,
      Math.max(
        size - extent,
        anchor === undefined ? size / 2 - extent * center : size * MARK_ANCHOR - extent * anchor
      )
    );
  }

  function clampPan(val, size, extent) {
    if (extent <= size) return (size - extent) / 2;
    return Math.min(0, Math.max(size - extent, val));
  }

  const box = section.highlight;
  const x = pinchZoom > 1 ? clampPan(panX, w, imageW * scale) : offset(w, imageW, section.x);
  const y = pinchZoom > 1 ? clampPan(panY, h, imageH * scale) : offset(h, imageH, section.y, box ? box[1] + box[3] / 2 : undefined);
  if (pinchZoom > 1) {
    panX = x;
    panY = y;
  }

  if (mark) {
    mark.hidden = !box;
    if (box) {
      Object.assign(mark.style, {
        left: x + box[0] * imageW * scale + 'px',
        top: y + box[1] * imageH * scale + 'px',
        width: Math.max(box[2] * imageW * scale, 10) + 'px',
        height: Math.max(box[3] * imageH * scale, 10) + 'px'
      });
    }
  }

  const tf = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  scan.style.webkitTransform = tf;
  scan.style.transform = tf;

  const extentW = imageW * scale;
  const extentH = imageH * scale;
  Object.assign(miniView.style, {
    left: (extentW <= w ? 0 : (-x / extentW) * 100) + '%',
    top: (extentH <= h ? 0 : (-y / extentH) * 100) + '%',
    width: Math.min(1, w / extentW) * 100 + '%',
    height: Math.min(1, h / extentH) * 100 + '%'
  });

  mini.hidden = !zoomedIn;
  miniDot.hidden = !box;
  if (box) {
    Object.assign(miniDot.style, {
      left: box[0] * 100 + '%',
      top: box[1] * 100 + '%',
      width: box[2] * 100 + '%',
      height: box[3] * 100 + '%'
    });
  }
}

function updateZoomButton() {
  const zoomBtn = el('zoom');
  zoomBtn.disabled = false;
  zoomBtn.textContent = '🔍';
  zoomBtn.title = lensActive ? 'إيقاف عدسة التكبير' : 'عدسة التكبير';
  zoomBtn.setAttribute('aria-pressed', String(lensActive));
}

function render(index) {
  if (!issue || index < 0 || index >= issue.sections.length) return;
  const pair = getSpreadPair(index);
  const renderIdx = pair.right;
  if (current !== renderIdx) {
    pinchZoom = 1;
    panX = 0;
    panY = 0;
  }
  current = renderIdx;
  const section = issue.sections[renderIdx];

  const list = el('section-list');
  if (list) {
    const navBtns = list.querySelectorAll('.section-nav');
    navBtns.forEach((b, i) => {
      if (i === renderIdx || i === pair.left) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    const button = navBtns[renderIdx];
    if (button) {
      const l = list.getBoundingClientRect();
      const r = button.getBoundingClientRect();
      if (r.top < l.top) list.scrollTop -= l.top - r.top;
      else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom;
    }
  }

  const progressIdx = pair.left >= 0 ? pair.left : renderIdx;
  progress.style.width = ((progressIdx + 1) / issue.sections.length) * 100 + '%';
  el('headline').textContent = section.title;
  el('copy').textContent = section.text;
  el('copy').hidden = false;
  if (el('copy-editor-wrap')) el('copy-editor-wrap').hidden = true;
  if (el('admin-text-bar')) el('admin-text-bar').hidden = !(isAdmin() && adminEditMode && Boolean(section.id));
  el('copy').parentElement.scrollTop = 0;
  if (pair.left >= 0) {
    el('position').textContent =
      'صفحتان ' + numbers.format(renderIdx + 1) + '–' + numbers.format(pair.left + 1) + ' من ' + numbers.format(issue.sections.length);
  } else {
    const pageInfo = section.page ? ' · ص ' + numbers.format(section.page) : '';
    el('position').textContent =
      'صفحة ' + numbers.format(renderIdx + 1) + ' من ' + numbers.format(issue.sections.length) + pageInfo;
  }
  el('prev').disabled = renderIdx === 0;
  el('next').disabled = (pair.left >= 0 ? pair.left : renderIdx) >= issue.sections.length - 1;
  updateZoomButton(section);
  updateSpreadButton();
  if (!arguments[1]) {
    try {
      saveUserProgress(renderIdx);
      if (pair.left >= 0) recordPageVisit(pair.left);
    } catch {}
  }

  scan.alt = 'صفحة من ' + el('publication').textContent + '، موضع ' + section.title;
  const targetImg = resolveImageUrl(section.image);
  if (scan.getAttribute('src') !== targetImg) {
    scan.hidden = true;
    if (mark) mark.hidden = true;
    mini.hidden = true;
    el('scanStatus').textContent = 'تحميل الصفحة…';
    scan.src = targetImg;
    if (scan.complete && scan.naturalWidth) scan.onload();
  } else {
    frame();
    pulse();
  }

  if (scanLeft) {
    if (pair.left >= 0 && issue.sections[pair.left]) {
      const leftSec = issue.sections[pair.left];
      const leftTarget = resolveImageUrl(leftSec.image);
      scanLeft.alt = 'صفحة من ' + el('publication').textContent + '، موضع ' + leftSec.title;
      if (scanLeft.getAttribute('src') !== leftTarget) {
        scanLeft.hidden = true;
        scanLeft.src = leftTarget;
        if (scanLeft.complete && scanLeft.naturalWidth) scanLeft.onload();
      } else {
        scanLeft.hidden = false;
        frame();
      }
    } else {
      scanLeft.hidden = true;
      scanLeft.removeAttribute('src');
      frame();
    }
  }
}

function isAdmin() {
  return Boolean(adminPin) || (Boolean(currentUser) && currentUserRole === 'admin');
}

function isUserApproved() {
  return isAdmin() || (Boolean(currentUser) && currentUserApproved);
}

function adminHeaders(extra = {}) {
  const h = { ...extra };
  if (adminPin) h['X-Admin-Pin'] = encodeURIComponent(adminPin);
  if (currentUser && currentUserPin) {
    h['X-User-Name'] = encodeURIComponent(currentUser);
    h['X-User-Pin'] = currentUserPin;
  }
  return h;
}

function updateAdminButton() {
  const btn = el('admin-toggle');
  if (!btn) return;
  const active = isAdmin();
  if (!active) adminEditMode = false;
  btn.hidden = !adminPin;
  btn.setAttribute('aria-pressed', String(active));
  btn.textContent = 'خروج الإدارة';
  if (el('admin-text-bar')) {
    el('admin-text-bar').hidden = !(active && adminEditMode && issue && Boolean(issue.sections[current]?.id));
  }
  if (el('admin-tools')) {
    el('admin-tools').hidden = !active;
  }
  document.querySelectorAll('a[href="scientific-american.html"], a[href="repertory.html"]').forEach(a => {
    a.hidden = !active;
  });
  if (el('admin-edit-btn')) {
    el('admin-edit-btn').hidden = !active;
    el('admin-edit-btn').setAttribute('aria-pressed', String(adminEditMode));
  }
  if ((!active || !adminEditMode) && el('copy-editor-wrap') && !el('copy-editor-wrap').hidden) {
    el('copy-editor-wrap').hidden = true;
    el('copy').hidden = false;
  }
}

async function saveSectionText(newText) {
  if (!issue || !isAdmin()) return false;
  const sec = issue.sections[current];
  if (!sec || !sec.id) return false;
  try {
    const res = await fetch('/api/update-section', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: sec.id, pub: currentPub, text: newText })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      adminPin = '';
      clearStoredAdminPin();
      updateAdminButton();
      buildSectionList();
      alert('انتهت صلاحية رمز الإدارة أو أنه غير صحيح.');
      return false;
    }
    if (!res.ok || !data.ok) throw Error(data.error || 'Update failed');
    sec.text = newText;
    el('copy').textContent = newText;
    return true;
  } catch {
    alert('تعذّر حفظ التعديل في قاعدة البيانات. حاول مجدداً.');
    return false;
  }
}

async function deleteSection(index) {
  if (!issue || !isAdmin()) return;
  const sec = issue.sections[index];
  if (!sec || !sec.id) {
    alert('تعذّر الحذف: هذا المقال محمّل من نسخة ثابتة دون قاعدة بيانات.');
    return;
  }
  if (!confirm(`هل تريد حذف المقال "${sec.title}" وعنوانه نهائياً من القائمة وقاعدة البيانات؟`)) {
    return;
  }
  try {
    const res = await fetch('/api/delete-section', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: sec.id, pub: currentPub, issue: currentIssueNum })
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      adminPin = '';
      sessionStorage.removeItem('waraq_admin_pin');
      updateAdminButton();
      buildSectionList();
      alert('انتهت صلاحية رمز الإدارة أو أنه غير صحيح.');
      return;
    }
    if (!res.ok || !data.ok) throw Error(data.error || 'Delete failed');

    issue.sections.splice(index, 1);
    buildSectionList();
    if (issue.sections.length === 0) {
      current = 0;
      el('headline').textContent = 'لا توجد مقالات في هذا العدد';
      el('copy').textContent = '';
      el('position').textContent = '';
      if (mark) mark.hidden = true;
      el('prev').disabled = true;
      el('next').disabled = true;
      progress.style.width = '0%';
    } else {
      render(Math.min(index, issue.sections.length - 1));
    }
  } catch {
    alert('تعذّر حذف المقال من قاعدة البيانات. حاول مجدداً.');
  }
}

function buildSectionList() {
  const listEl = el('section-list');
  if (!listEl || !issue) return;
  listEl.replaceChildren();
  listEl.hidden = false;
  const admin = isAdmin();
  issue.sections.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'section-item';

    const visited = getVisitedSet(currentPub, currentIssueNum);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'section-nav thumb-card' + (visited.has(i) ? ' is-visited' : '');
    b.title = s.title || ('صفحة ' + numbers.format(s.page || i + 1));
    if (i === current) b.setAttribute('aria-current', 'true');
    b.onclick = () => jump(i);

    const num = document.createElement('span');
    num.className = 'thumb-num';
    num.textContent = numbers.format(s.page || i + 1);

    const img = document.createElement('img');
    img.className = 'thumb-img';
    img.src = resolveImageUrl(s.image);
    img.alt = b.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    b.append(img, num);
    row.append(b);

    if (admin && adminEditMode && s.id) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'section-del';
      del.textContent = '✕';
      del.title = 'حذف الصفحة نهائياً';
      del.setAttribute('aria-label', 'حذف ' + b.title);
      del.onclick = e => {
        e.stopPropagation();
        deleteSection(i);
      };
      row.append(del);
    }

    listEl.append(row);
  });
}

async function loadIssueFile(url, editionText, pub = 'science', issueNum = 1) {
  const token = ++request;
  issue = null;
  currentPub = pub;
  currentIssueNum = issueNum;
  zoomedIn = false;
  wheelSum = 0;
  consumed = false;
  scan.hidden = true;
  scan.removeAttribute('src');

  for (const key of ['edition', 'position', 'headline', 'copy', 'section-list']) {
    el(key)?.replaceChildren();
  }
  for (const key of ['prev', 'next', 'zoom']) {
    el(key).disabled = true;
  }
  el('scanStatus').innerHTML = '';
  if (!isUserApproved()) {
    el('edition').textContent = editionText || '';
    showLockedState({
      unlocked: false,
      waiting: Boolean(currentUser),
      reason: currentUser
        ? 'حسابك («' + currentUser + '») بانتظار موافقة المدير لعرض المحتوى.'
        : 'المحتوى متاح للمستخدمين المعتمدين من المدير فقط. سجّل دخولك أولاً.'
    });
    return;
  }
  const access = getItemAccess(pub, issueNum);
  if (!access.unlocked) {
    el('edition').textContent = editionText || '';
    showLockedState(access);
    return;
  }
  el('scanStatus').textContent = 'تحميل العدد…';

  try {
    let response = await fetch(
      '/api/issue?pub=' + encodeURIComponent(pub) + '&issue=' + encodeURIComponent(issueNum),
      { headers: adminHeaders() }
    ).catch(() => null);
    if (response && response.status === 403) {
      showLockedState({
        unlocked: false,
        waiting: true,
        reason: 'المحتوى متاح للمستخدمين المعتمدين من المدير فقط.'
      });
      return;
    }
    if (!response || !response.ok) {
      response = await fetch(url);
    }
    if (!response.ok) throw Error();
    const data = await response.json();
    if (token !== request) return;
    issue = data;
    el('edition').textContent = editionText || ('مختارات من العدد الأول · ' + data.date);
    buildSectionList();
    if (data.sections.length > 0) {
      const saved = getSavedPage(pub, issueNum);
      const startIdx = saved > 0 && saved < data.sections.length ? saved : 0;
      render(startIdx, true);
      recordPageVisit(startIdx);
    } else {
      el('headline').textContent = 'لا توجد مقالات في هذا العدد';
      el('scanStatus').textContent = '';
    }
  } catch {
    if (token === request) {
      el('scanStatus').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة للمحاولة مجددًا.';
    }
  }
}

async function selectPublication() {
  const mainEl = document.querySelector('main');
  const indexUrl = mainEl.dataset.index;
  const issueSelect = el('issue-select');
  const yearSelect = el('year-select');

  if (indexUrl && issueSelect) {
    try {
      const sep = indexUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${indexUrl}${sep}_t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw Error();
      const idx = await res.json();
      const list = idx.issues || [];
      const pub = mainEl.dataset.publication || 'qafilah';

      const getIssueYear = item => {
        const m = (item.date || '').match(/[\d٠-٩]+هـ/) || (item.label || '').match(/\(([^)]+)\)/);
        return m ? (m[1] || m[0]) : '١٣٧٣هـ';
      };
      const getIssueShortLabel = item => {
        const base = item.label || ('العدد ' + numbers.format(item.issue) + (item.date ? ' · ' + item.date : ''));
        if (!yearSelect) return base;
        const year = getIssueYear(item);
        const esc = year.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return base
          .replace(new RegExp('\\s*\\(' + esc + '\\)'), '')
          .replace(new RegExp('\\s*' + esc), '')
          .trim() || base;
      };

      const years = [];
      for (const item of list) {
        const y = getIssueYear(item);
        if (!years.includes(y)) years.push(y);
      }
      if (yearSelect) {
        yearSelect.replaceChildren();
        for (const y of years) {
          yearSelect.add(new Option(y, y));
        }
        yearSelect.hidden = false;
      }

      const populateIssues = year => {
        issueSelect.replaceChildren();
        const filtered = yearSelect ? list.filter(item => getIssueYear(item) === year) : list;
        for (const item of filtered) {
          const opt = new Option(getIssueShortLabel(item), String(item.issue));
          opt.dataset.baseLabel = opt.textContent;
          issueSelect.add(opt);
        }
      };

      const pickNextUnread = items => {
        if (!items || !items.length) return null;
        return items.find(x => !getRecord(pub, x.issue).completed) || items[items.length - 1];
      };

      issueSelect.hidden = false;
      const params = new URLSearchParams(location.search);
      const requested = Number(params.get('issue'));
      let initial = list[0];
      if (requested) {
        initial = list.find(x => x.issue === requested) || list[0];
      } else {
        initial = pickNextUnread(list) || list[0];
      }

      const openByNum = (num, { syncUrl = false } = {}) => {
        const item = list.find(x => x.issue === Number(num)) || list[0];
        if (!item) return;
        const itemYear = getIssueYear(item);
        if (yearSelect && yearSelect.value !== itemYear) {
          yearSelect.value = itemYear;
          populateIssues(itemYear);
        } else if (!issueSelect.options.length) {
          populateIssues(itemYear);
        }
        issueSelect.value = String(item.issue);
        if (syncUrl) {
          const nextParams = new URLSearchParams(location.search);
          nextParams.set('issue', String(item.issue));
          const q = nextParams.toString();
          history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
        }
        loadIssueFile(
          item.file,
          item.label || ('العدد ' + numbers.format(item.issue) + ' · ' + item.date),
          pub,
          item.issue
        );
        refreshAccessIndicators();
      };

      if (yearSelect) {
        yearSelect.onchange = e => {
          const selectedYear = e.target.value;
          populateIssues(selectedYear);
          const yearItems = list.filter(x => getIssueYear(x) === selectedYear);
          const target = pickNextUnread(yearItems) || yearItems[0];
          if (target) openByNum(target.issue, { syncUrl: true });
        };
      }
      issueSelect.onchange = e => openByNum(e.target.value, { syncUrl: true });
      populateIssues(getIssueYear(initial));
      openByNum(initial.issue, { syncUrl: Boolean(requested) });
      return;
    } catch {
      el('scanStatus').textContent = 'تعذّر تحميل فهرس الأعداد. أعد تحميل الصفحة للمحاولة مجددًا.';
      return;
    }
  }

  const id = mainEl.dataset.publication || 'science';
  loadIssueFile('archive/' + id + '.json', undefined, id, 1);
}

scan.onload = () => {
  if (!issue) return;
  const expected = resolveImageUrl(issue.sections[current]?.image);
  if (expected && scan.getAttribute('src') !== expected) return;
  if (scan.naturalWidth && scan.naturalHeight) {
    document.documentElement.style.setProperty(
      '--page-ratio',
      String(scan.naturalWidth / scan.naturalHeight)
    );
  }
  if (miniImg.getAttribute('src') !== scan.src) miniImg.src = scan.src;
  mini.style.width = (scan.naturalWidth > scan.naturalHeight ? 120 : 68) + 'px';
  frame();
  scan.hidden = false;
  el('scanStatus').textContent = '';
  pulse();
};

mini.onclick = event => {
  if (!issue) return;
  const r = mini.getBoundingClientRect();
  const px = (event.clientX - r.left) / r.width;
  const py = (event.clientY - r.top) / r.height;
  let best = -1;
  let dist = Infinity;
  issue.sections.forEach((s, i) => {
    if (s.image !== issue.sections[current].image) return;
    const b = s.highlight;
    const cx = b ? b[0] + b[2] / 2 : s.x;
    const cy = b ? b[1] + b[3] / 2 : s.y;
    const d = (cx - px) ** 2 + (cy - py) ** 2;
    if (d < dist) {
      dist = d;
      best = i;
    }
  });
  if (best >= 0 && best !== current) jump(best);
};

if (scanLeft) {
  scanLeft.onload = () => {
    if (!issue) return;
    const pair = getSpreadPair(current);
    const expected = pair.left >= 0 ? resolveImageUrl(issue.sections[pair.left]?.image) : '';
    if (!expected || scanLeft.getAttribute('src') !== expected) return;
    scanLeft.hidden = false;
    frame();
  };
  scanLeft.onerror = () => {
    scanLeft.hidden = true;
  };
}

scan.onerror = () => {
  if (issue) el('scanStatus').textContent = 'تعذّر عرض الصورة. أعد تحميل الصفحة للمحاولة مجددًا.';
};

function jump(index) {
  render(index);
}

function stepTarget(direction) {
  if (!issue || !issue.sections.length) return -1;
  if (isSpreadActive()) {
    const pair = getSpreadPair(current);
    const target = direction > 0
      ? (pair.right === 0 ? 1 : pair.right + 2)
      : (pair.right <= 1 ? (pair.right === 0 ? -1 : 0) : pair.right - 2);
    if (target < 0 || target >= issue.sections.length) return -1;
    return target;
  }
  const target = current + direction;
  if (target < 0 || target >= issue.sections.length) return -1;
  return target;
}

el('prev').onclick = () => {
  const target = stepTarget(-1);
  if (target >= 0) jump(target);
};
el('next').onclick = () => {
  const target = stepTarget(1);
  if (target >= 0) jump(target);
};

if (el('spread-toggle')) {
  updateSpreadButton();
  el('spread-toggle').onclick = () => {
    spreadPref = !spreadPref;
    try { localStorage.setItem('waraq_spread', spreadPref ? '1' : '0'); } catch {}
    updateSpreadButton();
    if (issue) render(current, true);
  };
} else {
  syncSpreadLayoutClass();
}
const lensEl = document.createElement('div');
lensEl.id = 'magnifier-lens';
lensEl.className = 'magnifier-lens';
lensEl.hidden = true;
viewport.append(lensEl);

function updateMagnifier(clientX, clientY) {
  if (!lensActive || !scan.src || !scan.naturalWidth) {
    lensEl.hidden = true;
    return;
  }
  const vpRect = viewport.getBoundingClientRect();
  let targetEl = scan;
  let imgRect = scan.getBoundingClientRect();
  const inRight =
    clientX >= imgRect.left && clientX <= imgRect.right &&
    clientY >= imgRect.top && clientY <= imgRect.bottom;
  if (!inRight && scanLeft && !scanLeft.hidden && scanLeft.src && scanLeft.naturalWidth) {
    const leftRect = scanLeft.getBoundingClientRect();
    const inLeft =
      clientX >= leftRect.left && clientX <= leftRect.right &&
      clientY >= leftRect.top && clientY <= leftRect.bottom;
    if (inLeft) {
      targetEl = scanLeft;
      imgRect = leftRect;
    } else {
      lensEl.hidden = true;
      return;
    }
  } else if (!inRight) {
    lensEl.hidden = true;
    return;
  }
  const relX = clientX - imgRect.left;
  const relY = clientY - imgRect.top;
  const halfW = LENS_W / 2;
  const halfH = LENS_H / 2;
  lensEl.hidden = false;
  lensEl.style.backgroundImage = `url("${targetEl.src}")`;
  lensEl.style.backgroundSize = `${imgRect.width * LENS_ZOOM}px ${imgRect.height * LENS_ZOOM}px`;
  lensEl.style.backgroundPosition = `${-(relX * LENS_ZOOM - halfW)}px ${-(relY * LENS_ZOOM - halfH)}px`;
  lensEl.style.left = `${clientX - vpRect.left - halfW}px`;
  lensEl.style.top = `${clientY - vpRect.top - halfH}px`;
}

viewport.addEventListener('mousemove', e => {
  if (lensActive) updateMagnifier(e.clientX, e.clientY);
});
viewport.addEventListener('mouseleave', () => {
  lensEl.hidden = true;
});
viewport.addEventListener('touchstart', e => {
  if (lensActive && e.touches[0]) {
    updateMagnifier(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: true });
viewport.addEventListener('touchmove', e => {
  if (lensActive && e.touches[0]) {
    updateMagnifier(e.touches[0].clientX, e.touches[0].clientY);
  }
}, { passive: true });
viewport.addEventListener('touchend', () => {
  lensEl.hidden = true;
});

el('zoom').onclick = () => {
  lensActive = !lensActive;
  if (!lensActive) lensEl.hidden = true;
  viewport.classList.toggle('lens-on', lensActive);
  updateZoomButton();
};

if (el('del-selection')) {
  el('del-selection').onclick = async () => {
    const copyEl = el('copy');
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      alert('ظلّل الجزء الذي تريد مسحه من نص المقال أولاً.');
      return;
    }
    const range = sel.getRangeAt(0);
    if (!copyEl.contains(range.commonAncestorContainer)) {
      alert('يرجى تظليل النص داخل المقال نفسه.');
      return;
    }
    const pre = document.createRange();
    pre.selectNodeContents(copyEl);
    pre.setEnd(range.startContainer, range.startOffset);
    const startOffset = pre.toString().length;
    const selectedText = range.toString();
    if (!selectedText) return;
    const fullText = issue.sections[current]?.text || '';
    const newText = (
      fullText.slice(0, startOffset) + fullText.slice(startOffset + selectedText.length)
    )
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!confirm('هل تريد مسح الجزء المظلّل نهائياً من المقال وقاعدة البيانات؟')) return;
    sel.removeAllRanges();
    await saveSectionText(newText);
  };
}

if (el('edit-text-btn')) {
  el('edit-text-btn').onclick = () => {
    const sec = issue?.sections[current];
    if (!sec) return;
    el('copy-editor').value = sec.text;
    el('copy').hidden = true;
    el('copy-editor-wrap').hidden = false;
    el('copy-editor').focus();
  };
}

if (el('cancel-text-btn')) {
  el('cancel-text-btn').onclick = () => {
    el('copy-editor-wrap').hidden = true;
    el('copy').hidden = false;
  };
}

if (el('save-text-btn')) {
  el('save-text-btn').onclick = async () => {
    const ok = await saveSectionText(el('copy-editor').value);
    if (ok) {
      el('copy-editor-wrap').hidden = true;
      el('copy').hidden = false;
    }
  };
}

if (el('admin-toggle')) {
  updateAdminButton();
  el('admin-toggle').onclick = async () => {
    if (isAdmin()) {
      adminPin = '';
      clearStoredAdminPin();
      updateAdminButton();
      buildSectionList();
      selectPublication();
      return;
    }
    const pin = prompt('أدخل رمز الإدارة:');
    if (!pin) return;
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        alert('رمز الإدارة غير صحيح.');
        return;
      }
      adminPin = pin;
      setStoredAdminPin(pin);
      updateAdminButton();
      buildSectionList();
      selectPublication();
    } catch {
      alert('تعذّر التحقق من رمز الإدارة. تأكد من الاتصال بالخادم.');
    }
  };
}

viewport.addEventListener(
  'wheel',
  event => {
    if (!issue || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const delta =
      event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
    if (!delta) return;
    const now = performance.now();
    if (
      (consumed && now - lastStep > 600 && Math.abs(delta) >= 8) ||
      now - lastWheel > 160 ||
      Math.sign(delta) !== Math.sign(wheelSum)
    ) {
      consumed = false;
      wheelSum = 0;
    }
    lastWheel = now;
    wheelSum += delta;
    const next = stepTarget(Math.sign(delta));
    if (!consumed && next < 0) return;
    event.preventDefault();
    if (!consumed && Math.abs(wheelSum) >= 28) {
      consumed = true;
      lastStep = now;
      jump(next);
    }
  },
  { passive: false }
);

viewport.addEventListener(
  'touchstart',
  event => {
    if (!issue || !scan.complete || !scan.naturalWidth) return;
    if (event.touches.length === 2) {
      isPanning = false;
      const t0 = event.touches[0];
      const t1 = event.touches[1];
      pinchStartDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      pinchStartZoom = pinchZoom;
      const vpRect = viewport.getBoundingClientRect();
      pinchMidX = (t0.clientX + t1.clientX) / 2 - vpRect.left;
      pinchMidY = (t0.clientY + t1.clientY) / 2 - vpRect.top;
      if (pinchZoom === 1) {
        const w = viewport.clientWidth;
        const h = viewport.clientHeight;
        const fitScale = Math.min(w / scan.naturalWidth, h / scan.naturalHeight);
        panX = (w - scan.naturalWidth * fitScale) / 2;
        panY = (h - scan.naturalHeight * fitScale) / 2;
      }
      panBaseX = panX;
      panBaseY = panY;
      scan.style.transition = 'none';
    } else if (event.touches.length === 1 && pinchZoom > 1 && !lensActive) {
      isPanning = true;
      panStartX = event.touches[0].clientX;
      panStartY = event.touches[0].clientY;
      panBaseX = panX;
      panBaseY = panY;
      scan.style.transition = 'none';
    }
  },
  { passive: true }
);

viewport.addEventListener(
  'touchmove',
  event => {
    if (!issue || !scan.complete || !scan.naturalWidth) return;
    if (event.touches.length === 2 && pinchStartDist > 0) {
      event.preventDefault();
      const t0 = event.touches[0];
      const t1 = event.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const nextZoom = Math.min(4, Math.max(1, pinchStartZoom * (dist / pinchStartDist)));
      const ratio = nextZoom / pinchStartZoom;
      const vpRect = viewport.getBoundingClientRect();
      const midX = (t0.clientX + t1.clientX) / 2 - vpRect.left;
      const midY = (t0.clientY + t1.clientY) / 2 - vpRect.top;
      panX = midX - (pinchMidX - panBaseX) * ratio;
      panY = midY - (pinchMidY - panBaseY) * ratio;
      pinchZoom = nextZoom;
      frame();
    } else if (event.touches.length === 1 && isPanning && pinchZoom > 1 && !lensActive) {
      event.preventDefault();
      panX = panBaseX + (event.touches[0].clientX - panStartX);
      panY = panBaseY + (event.touches[0].clientY - panStartY);
      frame();
    }
  },
  { passive: false }
);

viewport.addEventListener(
  'touchend',
  event => {
    if (event.touches.length < 2) {
      pinchStartDist = 0;
    }
    if (event.touches.length === 0) {
      isPanning = false;
      scan.style.transition = '';
      if (pinchZoom <= 1.03) {
        pinchZoom = 1;
        panX = 0;
        panY = 0;
        frame();
      }
    }
  },
  { passive: true }
);

document.addEventListener('keydown', event => {
  if (!issue || event.altKey || event.ctrlKey || event.metaKey) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    jump(event.key === 'Home' ? 0 : issue.sections.length - 1);
    return;
  }
  const direction = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
  const target = direction ? stepTarget(direction) : -1;
  if (target >= 0) {
    event.preventDefault();
    jump(target);
  }
});

let lastSpreadActive = isSpreadActive();
function handleLayoutChange() {
  const nowActive = isSpreadActive();
  if (nowActive !== lastSpreadActive) {
    lastSpreadActive = nowActive;
    updateSpreadButton();
    if (issue) render(current, true);
  }
}
window.addEventListener('resize', handleLayoutChange);
window.addEventListener('orientationchange', () => setTimeout(handleLayoutChange, 150));

new ResizeObserver(frame).observe(viewport);

const STATIC_TAIL_TIMELINE = [
  { pub: 'manhal', issue: 1, title: 'المنهل · المجلد ٢٦ · الجزء ١ (١٣٨٥هـ)', href: 'manhal.html' },
  { pub: 'darah', issue: 1, title: 'الدارة · السنة الأولى · العدد ١ (١٣٩٥هـ)', href: 'darah.html' },
  { pub: 'uloom', issue: 1, title: 'العلوم والتقنية · السنة الأولى · العدد ١ (١٤٠٨هـ)', href: 'uloom.html' },
  { pub: 'faisalsci', issue: 1, title: 'الفيصل العلمية · العدد ١ (١٤٢٤هـ)', href: 'faisalsci.html' }
];

let TIMELINE = [
  { pub: 'qafilah', issue: 1, title: 'القافلة · المجلد ١ · العدد ١ (١٣٧٣هـ)', href: 'index.html?issue=1' },
  { pub: 'qafilah', issue: 2, title: 'القافلة · المجلد ١ · العدد ٢ (١٣٧٣هـ)', href: 'index.html?issue=2' },
  { pub: 'qafilah', issue: 3, title: 'القافلة · المجلد ١ · العدد ٣ (١٣٧٣هـ)', href: 'index.html?issue=3' },
  { pub: 'qafilah', issue: 4, title: 'القافلة · المجلد ١ · العدد ٥ (١٣٧٣هـ)', href: 'index.html?issue=4' },
  { pub: 'qafilah', issue: 5, title: 'القافلة · المجلد ١ · العدد ٦ (١٣٧٣هـ)', href: 'index.html?issue=5' },
  { pub: 'qafilah', issue: 6, title: 'القافلة · المجلد ١ · العدد ٧ (١٣٧٣هـ)', href: 'index.html?issue=6' },
  ...STATIC_TAIL_TIMELINE
];

async function syncTimelineFromQafilahIndex() {
  try {
    const res = await fetch(`archive/qafilah/index.json?_t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && Array.isArray(data.issues) && data.issues.length) {
      TIMELINE = [
        ...data.issues.map(it => ({
          pub: 'qafilah',
          issue: Number(it.issue),
          title: `القافلة · ${it.label || ('العدد ' + it.issue)}`,
          href: `index.html?issue=${it.issue}`
        })),
        ...STATIC_TAIL_TIMELINE
      ];
    }
  } catch {}
}

function progressKey(pub, issueNum) {
  return pub + ':' + issueNum;
}

function getRecord(pub, issueNum) {
  const raw = userProgress[progressKey(pub, issueNum)];
  if (!raw) return { pageIndex: 0, visited: [], completed: false, completedAt: null };
  if (typeof raw === 'number') return { pageIndex: raw, visited: [raw], completed: false, completedAt: null };
  return {
    pageIndex: Number(raw.pageIndex) || 0,
    visited: Array.isArray(raw.visited) ? raw.visited : [],
    completed: Boolean(raw.completed),
    completedAt: raw.completedAt || null
  };
}

function getVisitedSet(pub, issueNum) {
  return new Set(getRecord(pub, issueNum).visited);
}

function getSavedPage(pub, issueNum) {
  if (!currentUser) return 0;
  return getRecord(pub, issueNum).pageIndex;
}

function nextDay9AM(isoStr) {
  if (!isoStr) return new Date(0);
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return new Date(0);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0, 0, 0);
}

function getItemAccess(pub, issueNum) {
  if (isAdmin()) {
    return { unlocked: true, completed: getRecord(pub, issueNum).completed };
  }
  const idx = TIMELINE.findIndex(x => x.pub === pub && x.issue === issueNum);
  if (idx <= 0) {
    return { unlocked: true, completed: getRecord(pub, issueNum).completed };
  }
  if (!currentUser) {
    return {
      unlocked: false,
      reason: 'سجّل اسم المستخدم أولاً لقراءة الأعداد بالتسلسل التاريخي.',
      nextItem: TIMELINE[0]
    };
  }
  for (let i = 0; i < idx; i++) {
    const prev = TIMELINE[i];
    const rec = getRecord(prev.pub, prev.issue);
    if (!rec.completed) {
      return {
        unlocked: false,
        reason: 'يجب إكمال قراءة «' + prev.title + '» أولاً.',
        nextItem: prev
      };
    }
  }
  const prevItem = TIMELINE[idx - 1];
  const prevRec = getRecord(prevItem.pub, prevItem.issue);
  const unlockAt = nextDay9AM(prevRec.completedAt);
  if (Date.now() < unlockAt.getTime()) {
    const timeStr = unlockAt.toLocaleDateString('ar-SA', { weekday: 'long', month: 'long', day: 'numeric' });
    return {
      unlocked: false,
      waiting: true,
      unlockAt,
      reason: 'أكملت العدد السابق! يُفتح هذا العدد في اليوم التالي الساعة ٩:٠٠ صباحاً (' + timeStr + ').',
      nextItem: prevItem
    };
  }
  return { unlocked: true, completed: getRecord(pub, issueNum).completed };
}

function showLockedState(access) {
  const statusEl = el('scanStatus');
  if (!statusEl) return;
  statusEl.replaceChildren();
  const box = document.createElement('div');
  box.className = 'lock-card';

  if (!currentUser) {
    box.classList.add('login-card');
    const title = document.createElement('h3');
    title.className = 'lock-login-title';
    title.textContent = 'تسجيل الدخول';
    box.append(title);

    if (idleLoggedOut) {
      const note = document.createElement('p');
      note.className = 'lock-idle-note';
      note.textContent = 'تم تسجيل الخروج تلقائياً لعدم النشاط.';
      box.append(note);
    }

    const form = document.createElement('form');
    form.className = 'lock-login-form';
    form.innerHTML = `
      <input id="lock-user-input" type="text" maxlength="32" placeholder="اسم المستخدم…" autocomplete="username">
      <input id="lock-pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="الرقم السري (٤ أرقام)" autocomplete="current-password">
      <button type="submit">دخول</button>
    `;
    const pinInput = form.querySelector('#lock-pin-input');
    pinInput.addEventListener('input', e => {
      e.target.value = normalizePinInput(e.target.value);
    });
    form.onsubmit = e => {
      e.preventDefault();
      const u = form.querySelector('#lock-user-input').value.trim();
      const p = pinInput.value.trim();
      loginUser(u, p);
    };

    const errDiv = document.createElement('div');
    errDiv.id = 'lock-login-error';
    errDiv.className = 'lock-login-error';
    errDiv.hidden = true;

    const chips = document.createElement('div');
    chips.id = 'lock-user-chips';
    chips.className = 'lock-user-chips';

    box.append(form, errDiv, chips);
    statusEl.append(box);
    renderLockUserChips();
    return;
  }

  const icon = document.createElement('div');
  icon.className = 'lock-icon';
  icon.textContent = access.waiting ? '⏳' : '🔒';
  const msg = document.createElement('p');
  msg.textContent = access.reason;
  box.append(icon, msg);
  if (access.nextItem) {
    const a = document.createElement('a');
    a.className = 'lock-btn';
    a.href = access.nextItem.href;
    a.textContent = 'الانتقال إلى: ' + access.nextItem.title;
    box.append(a);
  }
  statusEl.append(box);
}

function refreshAccessIndicators() {
  // Update top <nav> magazine links
  const pubMap = {
    'index.html': 'qafilah',
    'manhal.html': 'manhal',
    'darah.html': 'darah',
    'uloom.html': 'uloom',
    'faisalsci.html': 'faisalsci'
  };
  document.querySelectorAll('.sidebar-head nav a').forEach(a => {
    const href = a.getAttribute('href') || '';
    const pub = pubMap[href];
    if (!pub) return;
    if (!a.dataset.baseTitle) a.dataset.baseTitle = a.textContent.trim();
    const items = TIMELINE.filter(x => x.pub === pub);
    const allDone = items.length > 0 && items.every(x => getRecord(x.pub, x.issue).completed);
    const anyUnlocked = items.some(x => getItemAccess(x.pub, x.issue).unlocked);
    a.classList.toggle('is-locked', !anyUnlocked);
    a.classList.toggle('is-completed', allDone);
    a.textContent = (allDone ? '✓ ' : (!anyUnlocked ? '🔒 ' : '')) + a.dataset.baseTitle;
  });

  // Update #issue-select options if present
  const sel = el('issue-select');
  if (sel) {
    for (const opt of sel.options) {
      if (!opt.dataset.baseLabel) opt.dataset.baseLabel = opt.textContent;
      const num = Number(opt.value);
      const acc = getItemAccess(currentPub, num);
      const prefix = acc.waiting ? '⏳ ' : (!acc.unlocked ? '🔒 ' : '');
      opt.textContent = prefix + opt.dataset.baseLabel;
      opt.classList.toggle('is-completed', Boolean(acc.completed));
    }
    const activeOpt = sel.options[sel.selectedIndex];
    sel.classList.toggle('is-completed', Boolean(activeOpt && activeOpt.classList.contains('is-completed')));
  }
}

function loadLocalProgress(username) {
  if (!username) return {};
  try {
    return JSON.parse(localStorage.getItem('waraq_progress_' + username) || '{}');
  } catch {
    return {};
  }
}

function saveLocalProgress(username, map) {
  if (!username) return;
  try {
    localStorage.setItem('waraq_progress_' + username, JSON.stringify(map));
  } catch {}
}

function updateUserBarUI() {
  const btn = el('user-btn');
  const note = el('user-progress-note');
  const logoutBtn = el('user-logout-btn');
  if (btn) {
    btn.textContent = currentUser ? '👤 ' + currentUser : '👤 تسجيل مستخدم';
    btn.classList.toggle('is-logged-in', Boolean(currentUser));
  }
  if (logoutBtn) logoutBtn.hidden = !currentUser;
  if (note) {
    if (!currentUser) {
      note.textContent = 'سجّل دخولك أولاً';
    } else if (!isUserApproved()) {
      note.textContent = '⏳ بانتظار موافقة المدير';
    } else if (issue && issue.sections.length) {
      const rec = getRecord(currentPub, currentIssueNum);
      note.textContent = rec.completed
        ? '✓ مقروء بالكامل'
        : 'مقروء ' + numbers.format(rec.visited.length) + ' / ' + numbers.format(issue.sections.length);
    } else {
      note.textContent = 'التسلسل التاريخي مفعّل';
    }
  }
  refreshAccessIndicators();
}

function syncProgressToServer(pub, issueNum, rec, immediate) {
  if (!currentUser || !currentUserPin) return;
  const send = () => {
    fetch('/api/progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-pin': currentUserPin
      },
      body: JSON.stringify({
        username: currentUser,
        pin: currentUserPin,
        pub,
        issue: issueNum,
        pageIndex: rec.pageIndex,
        visitedPages: rec.visited,
        isCompleted: rec.completed,
        completedAt: rec.completedAt
      })
    }).catch(() => {});
  };
  clearTimeout(saveProgressTimer);
  if (immediate) send();
  else saveProgressTimer = setTimeout(send, 350);
}

function recordPageVisit(index) {
  if (!currentUser || !issue || !issue.sections.length) return false;
  const key = progressKey(currentPub, currentIssueNum);
  const rec = getRecord(currentPub, currentIssueNum);
  const set = new Set(rec.visited);
  set.add(index);
  rec.visited = Array.from(set).sort((a, b) => a - b);
  rec.pageIndex = index;

  const list = el('section-list');
  const thumb = list?.querySelectorAll('.section-nav')[index];
  if (thumb) thumb.classList.add('is-visited');

  let justCompleted = false;
  if (!rec.completed && rec.visited.length >= issue.sections.length) {
    rec.completed = true;
    rec.completedAt = rec.completedAt || new Date().toISOString();
    justCompleted = true;
  }

  userProgress[key] = rec;
  saveLocalProgress(currentUser, userProgress);
  updateUserBarUI();
  updateAdminButton();
  syncProgressToServer(currentPub, currentIssueNum, rec, justCompleted);

  if (justCompleted) {
    el('scanStatus').textContent = '✓ أتممت قراءة هذا العدد! يُفتح العدد التالي غداً الساعة ٩:٠٠ صباحاً.';
  }
  return justCompleted;
}

function saveUserProgress(index) {
  recordPageVisit(index);
}

async function applyProgressRows(rows) {
  for (const r of rows || []) {
    let visited = [];
    try {
      visited = JSON.parse(r.visited_pages || '[]');
    } catch {}
    userProgress[progressKey(r.pub, r.issue_num)] = {
      pageIndex: Number(r.page_index) || 0,
      visited: Array.isArray(visited) ? visited : [],
      completed: Boolean(r.is_completed),
      completedAt: r.completed_at || null
    };
  }
  if (currentUser) saveLocalProgress(currentUser, userProgress);
}

function normalizePinInput(val) {
  return String(val || '')
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/\D/g, '')
    .slice(0, 4);
}

function showUserError(msg) {
  for (const id of ['user-error', 'lock-login-error']) {
    const errEl = el(id);
    if (!errEl) continue;
    errEl.textContent = msg || '';
    errEl.hidden = !msg;
  }
}

function resetIdleTimer() {
  lastActivityAt = Date.now();
  if (currentUser) {
    try { localStorage.setItem('waraq_last_activity_at', String(lastActivityAt)); } catch {}
  }
  clearTimeout(idleTimer);
  if (!currentUser) return;
  idleTimer = setTimeout(() => {
    if (currentUser) logoutUser(true);
  }, IDLE_TIMEOUT_MS);
}

for (const evt of ['mousemove', 'mousedown', 'keydown', 'touchstart', 'touchmove', 'scroll', 'wheel', 'pointerdown']) {
  window.addEventListener(evt, resetIdleTimer, { passive: true });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentUser && Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
    logoutUser(true);
  }
});
window.addEventListener('focus', () => {
  if (currentUser && Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
    logoutUser(true);
  }
});

async function loginUser(username, pin) {
  const clean = String(username || '').trim().slice(0, 32);
  const cleanPin = normalizePinInput(pin);
  if (!clean) {
    showUserError('الرجاء إدخال اسم المستخدم');
    return;
  }
  if (!/^\d{4}$/.test(cleanPin)) {
    showUserError('الرجاء إدخال رقم سري من ٤ أرقام فقط');
    return;
  }
  showUserError('');

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: clean, pin: cleanPin })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      showUserError(data.error || 'تعذر تسجيل الدخول');
      return;
    }
    const canonical = data.username || clean;
    currentUser = canonical;
    currentUserPin = cleanPin;
    currentUserRole = data.role === 'admin' ? 'admin' : 'user';
    currentUserApproved = Boolean(data.approved || currentUserRole === 'admin');
    idleLoggedOut = false;
    localStorage.setItem('waraq_user', canonical);
    localStorage.setItem('waraq_user_pin', cleanPin);
    localStorage.setItem('waraq_user_role', currentUserRole);
    localStorage.setItem('waraq_user_approved', currentUserApproved ? '1' : '0');
    userProgress = loadLocalProgress(canonical);
    await applyProgressRows(data.progress);
    if (!allUsers.includes(canonical)) allUsers.unshift(canonical);
    renderUserChips();
    resetIdleTimer();
  } catch {
    showUserError('تعذر الاتصال بالخادم');
    return;
  }

  if (el('user-name-input')) el('user-name-input').value = '';
  if (el('user-pin-input')) el('user-pin-input').value = '';
  updateUserBarUI();
  updateAdminButton();
  updateAdminButton();
  buildSectionList();
  const panel = el('user-panel');
  if (panel) panel.hidden = true;
  selectPublication();
  ensureApprovalPolling();
}

function logoutUser(fromIdle = false) {
  idleLoggedOut = Boolean(fromIdle);
  clearTimeout(idleTimer);
  currentUser = '';
  currentUserPin = '';
  currentUserRole = 'user';
  currentUserApproved = false;
  userProgress = {};
  localStorage.removeItem('waraq_user');
  localStorage.removeItem('waraq_user_pin');
  localStorage.removeItem('waraq_user_role');
  localStorage.removeItem('waraq_user_approved');
  localStorage.removeItem('waraq_last_activity_at');
  fetch('/api/logout', { method: 'POST' }).catch(() => {});
  showUserError('');
  updateUserBarUI();
  updateAdminButton();
  updateAdminButton();
  buildSectionList();
  const panel = el('user-panel');
  if (panel) panel.hidden = true;
  selectPublication();
  ensureApprovalPolling();
}

function renderLockUserChips() {
  const chips = el('lock-user-chips');
  if (!chips) return;
  chips.replaceChildren();
  for (const u of allUsers) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'user-chip';
    b.textContent = u;
    b.onclick = () => {
      const nameInput = el('lock-user-input');
      const pinInput = el('lock-pin-input');
      if (nameInput) nameInput.value = u;
      if (pinInput) {
        pinInput.value = '';
        pinInput.focus();
      }
      showUserError('');
    };
    chips.append(b);
  }
}

function renderUserChips() {
  renderLockUserChips();
  const chips = el('user-chips');
  if (!chips) return;
  chips.replaceChildren();
  for (const u of allUsers) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'user-chip' + (u === currentUser ? ' active' : '');
    b.textContent = u;
    b.onclick = () => {
      const nameInput = el('user-name-input');
      const pinInput = el('user-pin-input');
      if (nameInput) nameInput.value = u;
      if (pinInput) {
        pinInput.value = '';
        pinInput.focus();
      }
      showUserError('');
    };
    chips.append(b);
  }
}

async function changeAdminPin() {
  if (!isAdmin()) return;
  const newPin = prompt('أدخل رمز الإدارة الجديد (٤ خانات على الأقل):');
  if (!newPin) return;
  const cleanNew = newPin.trim();
  if (cleanNew.length < 4) {
    alert('يجب أن يكون رمز الإدارة الجديد ٤ خانات على الأقل.');
    return;
  }
  const confirmPin = prompt('أعد إدخال رمز الإدارة الجديد للتأكيد:');
  if (confirmPin === null) return;
  if (confirmPin.trim() !== cleanNew) {
    alert('الرمزان غير متطابقين.');
    return;
  }
  try {
    const res = await fetch('/api/admin/change-pin', {
      method: 'POST',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ currentPin: adminPin, newPin: cleanNew })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      alert(data.error || 'تعذر تغيير رمز الإدارة.');
      return;
    }
    adminPin = cleanNew;
    setStoredAdminPin(cleanNew);
    alert('تم تغيير رمز الإدارة بنجاح.');
  } catch {
    alert('تعذر الاتصال بالخادم.');
  }
}

async function openAdminUsersProgress() {
  if (!isAdmin()) return;
  let modal = el('admin-progress-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'admin-progress-modal';
    modal.className = 'admin-modal-backdrop';
    modal.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-label="تقدم المستخدمين">
        <div class="admin-modal-head">
          <strong>تقدم المستخدمين</strong>
          <button type="button" id="admin-modal-close" class="admin-modal-close">✕</button>
        </div>
        <div id="admin-modal-body" class="admin-modal-body">جاري التحميل…</div>
      </div>
    `;
    document.body.append(modal);
    el('admin-modal-close').onclick = () => { modal.hidden = true; };
    modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
  }
  modal.hidden = false;
  const bodyEl = el('admin-modal-body');
  bodyEl.textContent = 'جاري التحميل…';

  try {
    const res = await fetch('/api/admin/users-progress', {
      headers: adminHeaders()
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      modal.hidden = true;
      adminPin = '';
      clearStoredAdminPin();
      updateAdminButton();
      alert('انتهت صلاحية رمز الإدارة.');
      return;
    }
    if (!res.ok || !data.ok) {
      bodyEl.textContent = data.error || 'تعذر جلب البيانات.';
      return;
    }

    const byUser = new Map();
    for (const u of data.users || []) {
      byUser.set(u.username, { ...u, items: [] });
    }
    for (const p of data.progress || []) {
      if (!byUser.has(p.username)) {
        byUser.set(p.username, { username: p.username, role: 'user', items: [] });
      }
      byUser.get(p.username).items.push(p);
    }

    if (byUser.size === 0) {
      bodyEl.textContent = 'لا يوجد مستخدمون مسجلون بعد.';
      return;
    }

    const PUB_LABELS = {
      qafilah: 'القافلة',
      sa: 'العلوم الأمريكية',
      rep: 'مخزن الفنون والصناعات',
      manhal: 'المنهل',
      darah: 'الدارة',
      uloom: 'العلوم والتقنية',
      faisalsci: 'الفيصل العلمية'
    };
    const pubOrder = ['qafilah', 'sa', 'rep', 'manhal', 'darah', 'uloom', 'faisalsci'];
    const pubTotals = { qafilah: 5, sa: 1, rep: 1, manhal: 1, darah: 1, uloom: 1, faisalsci: 1 };
    const countFetchers = [
      fetch(`archive/qafilah/index.json?_t=${Date.now()}`).then(r => r.ok ? r.json() : null).then(d => {
        if (d && Array.isArray(d.issues)) pubTotals.qafilah = d.issues.length;
      }).catch(() => {}),
      fetch(`/api/sa/index?_t=${Date.now()}`, { headers: adminHeaders() }).then(r => r.ok ? r.json() : null).then(d => {
        if (d && d.ok && Array.isArray(d.issues)) pubTotals.sa = d.issues.length;
      }).catch(() => {}),
      fetch(`/api/rep/index?_t=${Date.now()}`, { headers: adminHeaders() }).then(r => r.ok ? r.json() : null).then(d => {
        if (d && d.ok && Array.isArray(d.issues)) pubTotals.rep = d.issues.length;
      }).catch(() => {}),
      ...['manhal', 'darah', 'uloom', 'faisalsci'].map(p =>
        fetch(`archive/${p}/index.json?_t=${Date.now()}`).then(r => r.ok ? r.json() : null).then(d => {
          if (d && Array.isArray(d.issues)) pubTotals[p] = d.issues.length;
        }).catch(() => {})
      )
    ];
    await Promise.all(countFetchers);
    const totalAll = pubOrder.reduce((sum, p) => sum + (pubTotals[p] || 0), 0);

    bodyEl.replaceChildren();
    for (const u of byUser.values()) {
      const completedCount = u.items.filter(x => x.is_completed && pubOrder.includes(x.pub)).length;
      const completedByPub = {};
      for (const it of u.items) {
        if (it.is_completed) {
          completedByPub[it.pub] = (completedByPub[it.pub] || 0) + 1;
        }
      }

      const card = document.createElement('div');
      card.className = 'admin-user-card';
      const head = document.createElement('div');
      head.className = 'admin-user-head';
      const userInfo = document.createElement('div');
      userInfo.className = 'admin-user-identity';
      const nameSpan = document.createElement('strong');
      nameSpan.textContent = u.username;
      const roleBadge = document.createElement('span');
      const roleClass = u.role === 'admin' ? 'is-admin' : (u.approved ? 'is-approved' : 'is-pending');
      roleBadge.className = `admin-role-badge ${roleClass}`;
      roleBadge.textContent = u.role === 'admin' ? 'مدير' : (u.approved ? 'معتمد' : 'بانتظار الموافقة');
      userInfo.append(nameSpan, roleBadge);

      const statSpan = document.createElement('span');
      statSpan.className = 'admin-total-stat';
      statSpan.textContent = `${completedCount} / ${totalAll} مكتمل`;
      head.append(userInfo, statSpan);
      card.append(head);

      const actions = document.createElement('div');
      actions.className = 'admin-user-actions';
      if (u.role !== 'admin') {
        const approveBtn = document.createElement('button');
        approveBtn.type = 'button';
        approveBtn.className = 'admin-action-btn';
        const nextApproved = !u.approved;
        approveBtn.textContent = u.approved ? '⛔ إلغاء الموافقة' : '✅ موافقة';
        approveBtn.onclick = async () => {
          const r = await fetch('/api/admin/approve-user', {
            method: 'POST',
            headers: adminHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ username: u.username, approved: nextApproved })
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok || !d.ok) {
            alert(d.error || 'تعذر تحديث حالة الموافقة.');
            return;
          }
          if (u.username === currentUser) {
            currentUserApproved = nextApproved;
            localStorage.setItem('waraq_user_approved', nextApproved ? '1' : '0');
            updateUserBarUI();
  updateAdminButton();
            selectPublication();
          }
          openAdminUsersProgress();
        };
        actions.append(approveBtn);
      }
      const roleBtn = document.createElement('button');
      roleBtn.type = 'button';
      roleBtn.className = 'admin-action-btn';
      const nextRole = u.role === 'admin' ? 'user' : 'admin';
      roleBtn.textContent = u.role === 'admin' ? '👤 جعله مستخدم عادي' : '⭐ ترقية لمدير';
      roleBtn.onclick = async () => {
        const r = await fetch('/api/admin/user-role', {
          method: 'POST',
          headers: adminHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ username: u.username, role: nextRole })
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) {
          alert(d.error || 'تعذر تغيير الصلاحية.');
          return;
        }
        if (u.username === currentUser) {
          currentUserRole = nextRole;
          localStorage.setItem('waraq_user_role', nextRole);
          updateAdminButton();
          buildSectionList();
        }
        openAdminUsersProgress();
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'admin-action-btn danger';
      delBtn.textContent = '🗑️ حذف';
      delBtn.onclick = async () => {
        if (!confirm(`هل تريد حذف المستخدم "${u.username}" وجميع بيانات تقدمه نهائياً؟`)) return;
        const r = await fetch('/api/admin/delete-user', {
          method: 'POST',
          headers: adminHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ username: u.username })
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) {
          alert(d.error || 'تعذر حذف المستخدم.');
          return;
        }
        allUsers = allUsers.filter(name => name !== u.username);
        renderUserChips();
        if (u.username === currentUser) {
          logoutUser();
        }
        openAdminUsersProgress();
      };

      actions.append(roleBtn, delBtn);
      card.append(actions);

      const list = document.createElement('div');
      list.className = 'admin-pub-grid';
      let zeroCount = 0;
      for (const pub of pubOrder) {
        const total = pubTotals[pub] || 0;
        const read = Math.min(total, completedByPub[pub] || 0);
        const pct = total ? Math.round((read / total) * 100) : 0;

        const tile = document.createElement('div');
        tile.className = 'admin-pub-tile' + (total > 0 && read >= total ? ' done' : (read > 0 ? ' partial' : ' is-unread'));
        if (read === 0) {
          tile.hidden = true;
          zeroCount++;
        }

        const pubName = document.createElement('span');
        pubName.className = 'admin-pub-name';
        pubName.textContent = PUB_LABELS[pub] || pub;

        const pubCount = document.createElement('span');
        pubCount.className = 'admin-pub-count';
        pubCount.textContent = `${read} / ${total}`;

        const bar = document.createElement('span');
        bar.className = 'admin-pub-bar';
        const barFill = document.createElement('span');
        barFill.className = 'admin-pub-bar-fill';
        barFill.style.width = `${pct}%`;
        bar.append(barFill);

        tile.append(pubName, pubCount, bar);
        list.append(tile);
      }
      card.append(list);
      if (zeroCount > 0) {
        const expandBtn = document.createElement('button');
        expandBtn.type = 'button';
        expandBtn.className = 'admin-expand-btn';
        let expanded = false;
        const syncLabel = () => {
          expandBtn.textContent = expanded ? '▴ إخفاء المجلات غير المقروءة' : `▾ عرض باقي المجلات (${zeroCount})`;
        };
        syncLabel();
        expandBtn.onclick = () => {
          expanded = !expanded;
          list.querySelectorAll('.admin-pub-tile.is-unread').forEach(t => { t.hidden = !expanded; });
          syncLabel();
        };
        card.append(expandBtn);
      }
      bodyEl.append(card);
    }
  } catch {
    bodyEl.textContent = 'تعذر الاتصال بالخادم.';
  }
}

async function initUserBar() {
  const head = document.querySelector('.sidebar-head');
  if (!head || el('user-bar')) return;

  const bar = document.createElement('div');
  bar.id = 'user-bar';
  bar.className = 'user-bar';
  bar.innerHTML = `
    <div class="user-bar-row">
      <button type="button" id="user-btn" class="user-btn"></button>
      <a href="profile.html" id="encyclopedia-link" class="user-encyclopedia-link" title="الموسوعة الشخصية">📚 موسوعتي</a>
      <span id="user-progress-note" class="user-note"></span>
    </div>
    <div id="user-panel" class="user-panel" hidden>
      <form id="user-form" class="user-form">
        <input id="user-name-input" type="text" maxlength="32" placeholder="الاسم…" autocomplete="username">
        <input id="user-pin-input" class="user-pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="٤ أرقام" autocomplete="current-password">
        <button type="submit">دخول</button>
        <button type="button" id="user-logout-btn" class="user-logout" hidden>خروج</button>
      </form>
      <div id="user-error" class="user-error" hidden></div>
      <div id="user-chips" class="user-chips"></div>
    </div>
  `;
  head.append(bar);

  const adminTools = document.createElement('div');
  adminTools.id = 'admin-tools';
  adminTools.className = 'admin-tools';
  adminTools.hidden = !isAdmin();
  adminTools.innerHTML = `
    <button type="button" id="admin-users-btn" class="admin-tool-btn icon-only" title="المستخدمون وتقدمهم" aria-label="المستخدمون وتقدمهم">👥</button>
    <button type="button" id="admin-pin-btn" class="admin-tool-btn icon-only" title="تغيير رمز الإدارة" aria-label="تغيير رمز الإدارة">🔑</button>
  `;
  head.append(adminTools);

  el('admin-users-btn').onclick = openAdminUsersProgress;
  el('admin-pin-btn').onclick = changeAdminPin;

  const toolActions = document.querySelector('.tool-actions');
  if (toolActions && !el('admin-edit-btn')) {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.id = 'admin-edit-btn';
    editBtn.className = 'admin-btn';
    editBtn.textContent = '✏️';
    editBtn.title = 'تعديل وحذف الصفحات';
    editBtn.setAttribute('aria-label', 'تعديل وحذف الصفحات');
    editBtn.setAttribute('aria-pressed', String(adminEditMode));
    editBtn.hidden = !isAdmin();
    editBtn.onclick = () => {
      adminEditMode = !adminEditMode;
      updateAdminButton();
      buildSectionList();
    };
    toolActions.prepend(editBtn);
  }

  el('user-btn').onclick = () => {
    const panel = el('user-panel');
    panel.hidden = !panel.hidden;
    showUserError('');
    if (!panel.hidden) el('user-name-input').focus();
  };

  el('user-pin-input').addEventListener('input', e => {
    e.target.value = normalizePinInput(e.target.value);
  });

  el('user-form').onsubmit = e => {
    e.preventDefault();
    const val = el('user-name-input').value.trim();
    const pin = el('user-pin-input').value.trim();
    loginUser(val, pin);
  };

  el('user-logout-btn').onclick = logoutUser;

  if (currentUser) {
    userProgress = loadLocalProgress(currentUser);
    resetIdleTimer();
  }
  updateUserBarUI();
  updateAdminButton();

  try {
    const res = await fetch('/api/users?_t=' + Date.now());
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.users)) {
      allUsers = data.users;
      renderUserChips();
    }
  } catch {}

  await refreshUserApprovalAndProgress(true);
}

let approvalPollTimer = null;

async function refreshUserApprovalAndProgress(forceReloadContent) {
  if (!currentUser || !currentUserPin) return;
  try {
    const wasApproved = isUserApproved();
    const res = await fetch('/api/progress?user=' + encodeURIComponent(currentUser) + '&_t=' + Date.now(), {
      headers: { 'x-user-pin': currentUserPin }
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      currentUserRole = data.role === 'admin' ? 'admin' : 'user';
      currentUserApproved = Boolean(data.approved || currentUserRole === 'admin');
      localStorage.setItem('waraq_user_role', currentUserRole);
      localStorage.setItem('waraq_user_approved', currentUserApproved ? '1' : '0');
      await applyProgressRows(data.progress);
      updateUserBarUI();
  updateAdminButton();
      updateAdminButton();
      buildSectionList();
      if (forceReloadContent || (!wasApproved && isUserApproved())) {
        selectPublication();
      }
      if (isUserApproved() && approvalPollTimer) {
        clearInterval(approvalPollTimer);
        approvalPollTimer = null;
      }
    } else if (res.status === 401) {
      logoutUser();
    }
  } catch {}
}

function ensureApprovalPolling() {
  if (approvalPollTimer) return;
  if (!currentUser || !currentUserPin || isUserApproved()) return;
  approvalPollTimer = setInterval(() => {
    if (!currentUser || !currentUserPin || isUserApproved()) {
      clearInterval(approvalPollTimer);
      approvalPollTimer = null;
      return;
    }
    refreshUserApprovalAndProgress(false);
  }, 5000);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentUser && currentUserPin && !isUserApproved()) {
    refreshUserApprovalAndProgress(false);
  }
});
window.addEventListener('focus', () => {
  if (currentUser && currentUserPin && !isUserApproved()) {
    refreshUserApprovalAndProgress(false);
  }
});

Promise.all([initUserBar(), syncTimelineFromQafilahIndex()]).then(() => {
  ensureApprovalPolling();
  selectPublication();
});

if (new URLSearchParams(location.search).get('admin') === '1' && !isAdmin()) {
  setTimeout(() => {
    const pin = prompt('أدخل رمز الإدارة:');
    if (!pin) return;
    fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    })
      .then(r => r.json().then(d => ({ ok: r.ok && d.ok })))
      .then(({ ok }) => {
        if (!ok) {
          alert('رمز الإدارة غير صحيح.');
          return;
        }
        adminPin = pin;
        setStoredAdminPin(pin);
        updateAdminButton();
        buildSectionList();
        selectPublication();
      })
      .catch(() => {});
  }, 300);
}
