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
let zoomToggled = false;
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
mini.innerHTML = '<img alt="" draggable="false" referrerpolicy="no-referrer"><div class="view"></div><div class="dot"></div>';
const miniImg = mini.querySelector('img');
const miniView = mini.querySelector('.view');
const miniDot = mini.querySelector('.dot');
const progress = document.createElement('div');
progress.id = 'progress';
viewport.append(mini, progress);

scan.referrerPolicy = 'no-referrer';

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

  let scale;
  if (section.width === 1) {
    scale = zoomToggled ? Math.max(w / imageW, fitScale * 1.65) : fitScale;
  } else {
    scale = zoomToggled ? fitScale : w / (imageW * section.width);
  }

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
  if (section.width === 1) {
    zoomBtn.textContent = zoomToggled ? 'عرض الصفحة كاملة' : 'تكبير الصفحة';
  } else {
    zoomBtn.textContent = zoomToggled ? 'تكبير موضع النص' : 'عرض الصفحة كاملة';
  }
  zoomBtn.setAttribute('aria-pressed', String(zoomToggled));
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
  el('position').textContent =
    'المقطع ' + numbers.format(index + 1) + ' من ' + numbers.format(issue.sections.length);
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

async function selectPublication() {
  const id =
    document.querySelector('main').dataset.publication ||
    (location.pathname.endsWith('/french.html')
      ? 'french'
      : location.pathname.endsWith('/british.html')
        ? 'british'
        : 'science');
  const token = ++request;
  issue = null;
  zoomToggled = false;
  wheelSum = 0;
  consumed = false;
  el('source').hidden = true;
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
    const response = await fetch('archive/' + id + '.json', { cache: 'no-store' });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (token !== request) return;
    issue = data;
    el('edition').textContent = 'مختارات من العدد الأول · ' + data.date;
    el('source').href = data.source;
    el('source').hidden = false;
    data.sections.forEach((s, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.title;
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

scan.onload = () => {
  if (!issue) return;
  const expected = issue.sections[current]?.image;
  if (expected && scan.getAttribute('src') !== expected) return;
  if (miniImg.getAttribute('src') !== scan.src) miniImg.src = scan.src;
  mini.style.width = (scan.naturalWidth > scan.naturalHeight ? 120 : 68) + 'px';
  mini.hidden = false;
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
  if (issue) el('scanStatus').textContent = 'تعذّر عرض الصورة. يمكنك فتح المصدر الأصلي.';
};

function jump(index) {
  zoomToggled = false;
  render(index);
}

el('prev').onclick = () => jump(current - 1);
el('next').onclick = () => jump(current + 1);
el('zoom').onclick = () => {
  zoomToggled = !zoomToggled;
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
