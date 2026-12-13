const byId = id => document.getElementById(id);
const arabic = new Intl.NumberFormat('ar-EG');
const formatDate = new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});

let currentIssue = null;
let currentRows = [];
let original = false;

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

function render() {
  if (!currentIssue) return;
  const page = byId('page'), scan = byId('scan'), edition = byId('edition'), mode = byId('mode');
  const index = Number(page.value) || 0;
  scan.src = currentIssue.pages[index];
  scan.alt = 'مسح الصفحة ' + arabic.format(index + 1) + ' من العدد ' + arabic.format(currentIssue.number);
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
  const [response, textResponse] = await Promise.all([
    fetch(`archive/sa/${issueId}.json?v=3`),
    fetch(`archive/sa/${issueId}-text.json?v=3`)
  ]);
  if (!response.ok || !textResponse.ok) throw new Error();
  currentIssue = await response.json();
  currentRows = await textResponse.json();

  document.querySelector('h1').textContent = currentIssue.title;
  byId('english').textContent = currentIssue.english;
  byId('volume').textContent = 'المجلد ' + arabic.format(currentIssue.volume);
  byId('number').textContent = 'العدد ' + arabic.format(currentIssue.number);
  const date = document.querySelector('time');
  date.dateTime = currentIssue.date;
  date.textContent = currentIssue.city + '، ' + formatDate.format(new Date(currentIssue.date + 'T00:00:00Z'));
  byId('source').href = currentIssue.source;

  const page = byId('page');
  page.replaceChildren();
  for (const [index] of currentIssue.pages.entries()) {
    page.add(new Option(arabic.format(index + 1), String(index)));
  }
  render();
}

byId('scan').onload = fitText;
byId('page').onchange = render;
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

openIssue(issueSel ? issueSel.value : '001').catch(() => {
  byId('note').textContent = 'تعذّر تحميل العدد. أعد تحميل الصفحة.';
});
