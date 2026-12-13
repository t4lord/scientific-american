const byId = id => document.getElementById(id);
const arabic = new Intl.NumberFormat('ar-EG');
const formatDate = new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
async function openIssue() {
  const response = await fetch('archive/sa/001.json');
  if (!response.ok) throw new Error();
  const issue = await response.json();
  const page = byId('page'), scan = byId('scan'), edition = byId('edition'), mode = byId('mode');
  let original = false;
  document.querySelector('h1').textContent = issue.title;
  byId('english').textContent = issue.english;
  byId('volume').textContent = 'المجلد '+arabic.format(issue.volume);
  byId('number').textContent = 'العدد '+arabic.format(issue.number);
  const date = document.querySelector('time');
  date.dateTime = issue.date;
  date.textContent = issue.city+'، '+formatDate.format(new Date(issue.date+'T00:00:00Z'));
  byId('source').href = issue.source;
  for (const [index] of issue.pages.entries()) page.add(new Option(arabic.format(index+1), String(index)));
  for (const item of issue.headings) {
    const label = document.createElement('div');
    const [x,y,w,h] = item.box;
    label.className = 'heading'+(item.title.includes('السكك')?' feature':'');
    Object.assign(label.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
    label.textContent = item.title;
    byId('titles').append(label);
  }
  byId('rail').textContent = issue.featureTranslation;
  function render() {
    const index = Number(page.value);
    scan.src = issue.pages[index];
    scan.alt = 'مسح الصفحة '+arabic.format(index+1)+' من العدد '+arabic.format(issue.number);
    edition.hidden = original || index!==0;
    mode.disabled = index!==0;
    mode.textContent = original?'عرض المعاينة العربية':'عرض الأصل';
    byId('note').textContent = index!==0?'الصفحة الأصلية':original?'الصفحة الأولى الأصلية':'معاينة عربية جزئية · ترويسة مستوحاة من الأصل';
  }
  page.onchange = render;
  mode.onclick = () => { original = !original; render(); };
  byId('zoom').onclick = () => {
    const large = byId('sheet').classList.toggle('large');
    byId('zoom').setAttribute('aria-pressed',String(large));
    byId('zoom').textContent = large?'ملاءمة الصفحة':'تكبير';
  };
  render();
}
openIssue().catch(() => { byId('note').textContent='تعذّر تحميل العدد. أعد تحميل الصفحة.'; });
