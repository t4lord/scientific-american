'use strict';
const el = id => document.getElementById(id);
const scan = el('scan');
const viewport = el('viewport');
const numbers = new Intl.NumberFormat('ar');
let issue = null;
let current = 0;
let overview = false;
let request = 0;
let wheelSum = 0;
let lastWheel = 0;
let consumed = false;
let lastStep = 0;

function frame() {
  if (!issue || !scan.complete || !scan.naturalWidth) return;
  const section = issue.sections[current];
  const w = viewport.clientWidth, h = viewport.clientHeight;
  const imageW = scan.naturalWidth, imageH = scan.naturalHeight;
  const scale = (overview || section.width === 1) ? Math.min(w / imageW, h / imageH) : w / (imageW * section.width);
  function offset(size, imageSize, center) {
    const extent = imageSize * scale;
    if (extent <= size) return (size - extent) / 2;
    return Math.min(0, Math.max(size - extent, size / 2 - extent * center));
  }
  const x = offset(w, imageW, section.x), y = offset(h, imageH, section.y);
  const mark=el('highlight'); if(mark){const b=section.highlight;mark.hidden=!b;if(b){Object.assign(mark.style,{left:(x+b[0]*imageW*scale)+'px',top:(y+b[1]*imageH*scale)+'px',width:(b[2]*imageW*scale)+'px',height:(b[3]*imageH*scale)+'px'});}}
  scan.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
}

function render(index) {
  if (!issue || index < 0 || index >= issue.sections.length) return;
  current = index;
  const section = issue.sections[index];
  el('sections').value = String(index);
  el('section-list')?.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
  el('headline').textContent = section.title;
  el('copy').textContent = section.text;
  el('copy').parentElement.scrollTop = 0;
  el('position').textContent = 'المقطع ' + numbers.format(index + 1) + ' من ' + numbers.format(issue.sections.length);
  el('prev').disabled = index === 0;
  el('next').disabled = index === issue.sections.length - 1;
  el('zoom').disabled = false;
  el('zoom').textContent = overview ? 'تكبير موضع النص' : 'عرض الصفحة كاملة';
  el('zoom').setAttribute('aria-pressed', String(overview));
  scan.alt = 'صفحة من ' + el('publication').textContent + '، موضع ' + section.title;
  if (scan.getAttribute('src') !== section.image) {
    scan.hidden = true;
    el('scanStatus').textContent = 'تحميل الصفحة…';
    scan.src = section.image;
  } else frame();
}

async function selectPublication() {
  const id = document.querySelector('main').dataset.publication || (location.pathname.endsWith('/french.html') ? 'french' : location.pathname.endsWith('/british.html') ? 'british' : 'science');
  const token = ++request;
  issue = null;
  overview = false;
  wheelSum = 0;
  consumed = false;
  el('source').hidden = true;
  scan.hidden = true;
  scan.removeAttribute('src');
  for (const key of ['edition','position','headline','copy','sections']) el(key).replaceChildren();
  for (const key of ['prev','next','zoom','sections']) el(key).disabled = true;
  el('scanStatus').textContent = 'تحميل العدد…';
  try {
    const response = await fetch('archive/' + id + '.json', {cache:'no-store'});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (token !== request) return;
    issue = data;
    el('edition').textContent = 'مختارات من العدد الأول · ' + data.date;
    el('source').href = data.source;
    el('source').hidden = false;
    data.sections.forEach((s,i) => {el('sections').add(new Option(s.title,i));const b=document.createElement('button');b.textContent=s.title;b.onclick=()=>jump(i);el('section-list')?.append(b);});
    el('sections').disabled = false;
    render(0);
  } catch {
    if (token === request) el('scanStatus').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة للمحاولة مجددًا.';
  }
}
scan.onload = () => { if (issue) { frame(); scan.hidden = false; el('scanStatus').textContent = ''; } };
scan.onerror = () => { if (issue) el('scanStatus').textContent = 'تعذّر عرض الصورة. يمكنك فتح المصدر الأصلي.'; };
function jump(index) { overview = false; render(index); }
el('sections').onchange = e => jump(Number(e.target.value));
el('prev').onclick = () => jump(current - 1);
el('next').onclick = () => jump(current + 1);
el('zoom').onclick = () => { overview = !overview; render(current); };
viewport.addEventListener('wheel', event => {
  if (!issue || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
  if (!delta) return;
  const now = performance.now();
  if ((consumed && now - lastStep > 600 && Math.abs(delta) >= 8) || now - lastWheel > 160 || Math.sign(delta) !== Math.sign(wheelSum)) {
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
}, {passive:false});
viewport.onkeydown = event => {
  const direction = {ArrowDown:1, PageDown:1, ArrowUp:-1, PageUp:-1}[event.key];
  if (direction && issue && current + direction >= 0 && current + direction < issue.sections.length) {
    event.preventDefault();
    jump(current + direction);
  }
};
new ResizeObserver(frame).observe(viewport);

selectPublication();
