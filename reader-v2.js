'use strict';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

const el = id => document.getElementById(id);
const scan = el('scan');
const viewport = el('viewport');
const mark = el('highlight');
const numbers = new Intl.NumberFormat('ar');

let issue = null;
let current = 0;
let zoomedIn = false;
let request = 0;
let wheelSum = 0;
let lastWheel = 0;
let consumed = false;
let lastStep = 0;
let touchStartY = null;
let touchStartX = null;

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
  const section = issue.sections[current];
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const imageW = scan.naturalWidth;
  const imageH = scan.naturalHeight;
  const fitScale = Math.min(w / imageW, h / imageH);
  const scale = zoomedIn
    ? section.width === 1
      ? Math.max(w / imageW, fitScale * 1.65)
      : w / (imageW * section.width)
    : fitScale;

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

  const box = section.highlight;
  const x = offset(w, imageW, section.x);
  const y = offset(h, imageH, section.y, box ? box[1] + box[3] / 2 : undefined);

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

  scan.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';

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

function updateZoomButton(section) {
  const zoomBtn = el('zoom');
  zoomBtn.disabled = false;
  zoomBtn.textContent = zoomedIn
    ? 'عرض الصفحة كاملة'
    : section.width === 1
      ? 'تكبير الصفحة'
      : 'تكبير موضع النص';
  zoomBtn.setAttribute('aria-pressed', String(zoomedIn));
}

function render(index) {
  if (!issue || index < 0 || index >= issue.sections.length) return;
  current = index;
  const section = issue.sections[index];

  const list = el('section-list');
  if (list) {
    list.querySelectorAll('button').forEach((b, i) => {
      if (i === index) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    const button = list.children[index];
    if (button) {
      const l = list.getBoundingClientRect();
      const r = button.getBoundingClientRect();
      if (r.top < l.top) list.scrollTop -= l.top - r.top;
      else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom;
    }
  }

  progress.style.width = ((index + 1) / issue.sections.length) * 100 + '%';
  el('headline').textContent = section.title;
  el('copy').textContent = section.text;
  el('copy').parentElement.scrollTop = 0;
  const pageInfo = section.page ? ' · ص ' + numbers.format(section.page) : '';
  el('position').textContent =
    'المقطع ' + numbers.format(index + 1) + ' من ' + numbers.format(issue.sections.length) + pageInfo;
  el('prev').disabled = index === 0;
  el('next').disabled = index === issue.sections.length - 1;
  updateZoomButton(section);

  scan.alt = 'صفحة من ' + el('publication').textContent + '، موضع ' + section.title;
  if (scan.getAttribute('src') !== section.image) {
    scan.hidden = true;
    if (mark) mark.hidden = true;
    mini.hidden = true;
    el('scanStatus').textContent = 'تحميل الصفحة…';
    scan.src = section.image;
  } else {
    frame();
    pulse();
  }
}

async function loadIssueFile(url, editionText) {
  const token = ++request;
  issue = null;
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
  el('scanStatus').textContent = 'تحميل العدد…';

  try {
    const response = await fetch(url);
    if (!response.ok) throw Error();
    const data = await response.json();
    if (token !== request) return;
    issue = data;
    el('edition').textContent = editionText || ('مختارات من العدد الأول · ' + data.date);
    data.sections.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = (s.page ? '[ص ' + numbers.format(s.page) + '] ' : '') + s.title;
      b.onclick = () => jump(i);
      el('section-list')?.append(b);
    });
    render(0);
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

  if (indexUrl && issueSelect) {
    try {
      const res = await fetch(indexUrl);
      if (!res.ok) throw Error();
      const idx = await res.json();
      const list = idx.issues || [];
      issueSelect.replaceChildren();
      for (const item of list) {
        issueSelect.add(
          new Option('العدد ' + numbers.format(item.issue) + ' · ' + item.date, String(item.issue))
        );
      }
      issueSelect.hidden = false;
      const params = new URLSearchParams(location.search);
      const requested = Number(params.get('issue')) || 1;
      const initial = list.find(x => x.issue === requested) || list[0];
      const openByNum = num => {
        const item = list.find(x => x.issue === Number(num)) || list[0];
        if (!item) return;
        issueSelect.value = String(item.issue);
        const u = new URL(location.href);
        u.searchParams.set('issue', String(item.issue));
        history.replaceState(null, '', u);
        loadIssueFile(
          item.file,
          'المجلد الأول · العدد ' + numbers.format(item.issue) + ' · ' + item.date
        );
      };
      issueSelect.onchange = e => openByNum(e.target.value);
      openByNum(initial.issue);
      return;
    } catch {
      el('scanStatus').textContent = 'تعذّر تحميل فهرس الأعداد. أعد تحميل الصفحة للمحاولة مجددًا.';
      return;
    }
  }

  const id = mainEl.dataset.publication || 'science';
  loadIssueFile('archive/' + id + '.json');
}

scan.onload = () => {
  if (!issue) return;
  const expected = issue.sections[current]?.image;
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

scan.onerror = () => {
  if (issue) el('scanStatus').textContent = 'تعذّر عرض الصورة. أعد تحميل الصفحة للمحاولة مجددًا.';
};

function jump(index) {
  render(index);
}

el('prev').onclick = () => jump(current - 1);
el('next').onclick = () => jump(current + 1);
el('zoom').onclick = () => {
  zoomedIn = !zoomedIn;
  render(current);
};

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
    const next = current + Math.sign(delta);
    if (!consumed && (next < 0 || next >= issue.sections.length)) return;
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
    if (event.touches.length !== 1) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  },
  { passive: true }
);

viewport.addEventListener(
  'touchend',
  event => {
    if (!issue || touchStartX === null || touchStartY === null || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const next = current + (dx > 0 ? 1 : -1);
      if (next >= 0 && next < issue.sections.length) jump(next);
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
  if (direction && current + direction >= 0 && current + direction < issue.sections.length) {
    event.preventDefault();
    jump(current + direction);
  }
});

new ResizeObserver(frame).observe(viewport);

selectPublication();
