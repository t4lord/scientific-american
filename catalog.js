'use strict';
const year = document.querySelector('#year');
const month = document.querySelector('#month');
const day = document.querySelector('#day');
const coverage = document.querySelector('#coverage');
const now = new Date();
const number = new Intl.NumberFormat('ar', {useGrouping:false});
const monthName = new Intl.DateTimeFormat('ar', {month:'long', timeZone:'UTC'});
const monthCodes = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const historical = 'https://theguardian.newspapers.com/search/results/';
for (let y = 1821; y <= now.getFullYear(); y++) year.add(new Option(number.format(y), y));

function updateMonths() {
  const previous = month.value;
  month.replaceChildren(new Option('كل الشهور', ''));
  const y = Number(year.value);
  const end = y === now.getFullYear() ? now.getMonth() + 1 : 12;
  for (let m = y === 1821 ? 5 : 1; m <= end; m++) {
    month.add(new Option(monthName.format(new Date(Date.UTC(y,m-1,1))), m));
  }
  if ([...month.options].some(o => o.value === previous)) month.value = previous;
  updateDays();
}
function updateDays() {
  const previous = day.value;
  const y = Number(year.value), m = Number(month.value);
  day.replaceChildren(new Option('كل الأيام', ''));
  day.disabled = !m;
  if (m) {
    const last = y === now.getFullYear() && m === now.getMonth()+1 ? now.getDate() : new Date(y,m,0).getDate();
    for (let d = y===1821 && m===5 ? 5 : 1; d <= last; d++) day.add(new Option(number.format(d),d));
    if ([...day.options].some(o => o.value === previous)) day.value = previous;
  }
  updateHint();
}
function updateHint() {
  const modern = Number(year.value)>2009;
  coverage.textContent = modern ? 'اختر الشهر واليوم لفتح مواد الطبعة البريطانية لدى الغارديان. قد يخلو تاريخ البحث من عدد.' :
    'يفتح البحث في النسخ المصوّرة للغارديان لدى Newspapers.com. تعرض النتائج الصفحات المفهرسة ضمن الفترة المختارة.';
  month.required = day.required = modern;
}
year.onchange = updateMonths;
month.onchange = updateDays;
document.querySelector('#lookup').onsubmit = event => {
  event.preventDefault();
  const y = Number(year.value), m = Number(month.value), d = Number(day.value);
  if (y===1821 && m===5 && d===5) { location.assign('index.html#guardian'); return; }
  if (y>2009) {
    if (!m || !d) return;
    location.assign('https://www.theguardian.com/theguardian/'+y+'/'+monthCodes[m-1]+'/'+String(d).padStart(2,'0'));
    return;
  }
  const stamp = (mm,dd) => [y,String(mm).padStart(2,'0'),String(dd).padStart(2,'0')].join('-');
  const start = stamp(m || (y===1821?5:1), d || (y===1821 && (!m || m===5)?5:1));
  const end = stamp(m || 12, d || new Date(y,m || 12,0).getDate());
  const result = new URL(historical);
  result.searchParams.set('publication-ids','5077');
  result.searchParams.set('date',start===end ? start : start+'_'+end);
  location.assign(result.href);
};
updateMonths();
