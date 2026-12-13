const byId = id => document.getElementById(id);
const arabic = new Intl.NumberFormat('ar-EG');
const formatDate = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

let currentIssue = null;
let currentRows = [];
let currentPageIdx = 0;
let original = false;
let currentObjectUrl = null;

function authHeaders(extra = {}) {
  const h = { ...extra };
  const u = localStorage.getItem('waraq_user') || '';
  const p = localStorage.getItem('waraq_user_pin') || '';
  const ap = sessionStorage.getItem('waraq_admin_pin') || '';
  if (u && p) {
    h['X-User-Name'] = encodeURIComponent(u);
    h['X-User-Pin'] = p;
  }
  if (ap) h['X-Admin-Pin'] = ap;
  return h;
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
}

const dialog = byId('articleDialog');
const compare = byId('compare');
compare.onclick = () => {
  byId('englishText').hidden = !byId('englishText').hidden;
  compare.textContent = byId('englishText').hidden ? 'مقارنة النص الإنجليزي' : 'إخفاء النص الإنجليزي';
};
byId('close').onclick = () => dialog.close();

function openArticle(row) {
  const parts = currentRows.filter(part => part.page === row.page && part.article === row.article);
  byId('arabicText').textContent = parts.map(part => part.ar).join('\n');
  byId('englishText').textContent = parts.map(part => part.en).join('\n');
  byId('englishText').hidden = true;
  compare.textContent = 'مقارنة النص الإنجليزي';
  dialog.showModal();
  dialog.scrollTop = 0;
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
  mode.textContent = original ? 'عرض الترجمة العربية' : 'عرض الأصل';
  byId('note').textContent = original ? 'الصفحة الأصلية' : 'اضغط على النص لقراءته بحجم مريح';
  const wsBase = currentIssue.wikisourceBase || ('https://en.wikisource.org/wiki/Page:Scientific_American_-_Series_1_-_Volume_001_-_Issue_' + String(currentIssue.number).padStart(2, '0') + '.pdf/');
  byId('transcript').href = wsBase + (index + 1);
  const container = byId('regions');
  container.replaceChildren();
  for (const row of currentRows.filter(r => r.page === index + 1)) {
    const button = document.createElement('button');
    button.className = 'region';
    const [x, y, right, bottom] = row.rect;
    Object.assign(button.style, {
      left: x / 604 * 100 + '%',
      top: y / 826 * 100 + '%',
      width: (right - x) / 604 * 100 + '%',
      height: (bottom - y) / 826 * 100 + '%'
    });
    const text = document.createElement('span');
    const firstBreak = row.ar.search(/\n| — /);
    if (firstBreak > 0 && firstBreak < 70) {
      const heading = document.createElement('strong');
      heading.textContent = row.ar.slice(0, firstBreak);
      text.append(heading, document.createTextNode(row.ar.slice(firstBreak)));
    } else {
      text.textContent = row.ar;
    }
    button.append(text);
    button.setAttribute('aria-label', 'قراءة ' + row.ar.slice(0, 70));
    button.onclick = () => openArticle(row);
    container.append(button);
  }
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
  currentPageIdx = 0;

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
  const res = await fetch('/api/sa/index', { headers: authHeaders() });
  if (res.status === 401 || res.status === 403) {
    showGate();
    return false;
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok && data.ok && Array.isArray(data.issues) && data.issues.length) {
    const prev = issueSel.value;
    issueSel.replaceChildren();
    for (const item of data.issues) {
      issueSel.add(new Option(item.label || item.id, item.id));
    }
    if (prev && [...issueSel.options].some(o => o.value === prev)) {
      issueSel.value = prev;
    }
  }
  await openIssue(issueSel.value || '001');
  return true;
}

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
