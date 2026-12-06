'use strict';

const $ = id => document.getElementById(id);
const host = 'https://en.wikisource.org';
const wiki = host + '/wiki/';
const MAX_PERSISTENT_IMAGES = 300;
const READ_KEY = 'sciam-read-v2';
const LEGACY_READ_KEYS = ['sciam-read-v1', 'sciam-read-backup'];
const KEY_STORAGE = 'sciam-openrouter-key';
const MODEL_STORAGE = 'sciam-ai-model';
const IMAGE_IDS_STORAGE = 'sciam-image-ids-v2';

let issueTitle = '';
let items = [];
let selected = '';
let article = null;
let lang = 'en';
let seq = 0;
let issueSeq = 0;
let aiKey = '';
let aiHistory = [];
let aiArticle = '';
let imageRun = 0;

const imageSeen = new Map();
const imageQueries = new Map();
let persistentSeen = [];

const titleAr = {
  'The Scientific American': 'افتتاحية المجلة',
  'Wife, Children and Friends': 'الزوجة والأطفال والأصدقاء',
  Attraction: 'التجاذب',
  'Improved railroad cars': 'عربات السكك الحديدية',
  'Front page': 'الصفحة الأولى',
  'Making Articles in Horn': 'صناعة الأدوات من القرون',
  'A Smoke Filter for Locomotives': 'مرشح دخان القاطرات',
  'Burning Well': 'البئر المشتعلة',
  'New Article of Export': 'سلعة تصدير جديدة',
  'Extraordinary Phenomenon': 'ظاهرة استثنائية',
  'Improvement in Oregon': 'التطور في أوريغون',
  'Portrait Painting': 'رسم الصور الشخصية',
  'Great Improvement in Lithographic Printing': 'تطوير الطباعة الحجرية',
  'A Sensible Horse': 'حصان ذكي',
  'The Properties of Zinc': 'خصائص الزنك',
  'A Specimen of Vegetable Silk': 'الحرير النباتي',
  'Cause of Sound in Thunder': 'سبب صوت الرعد',
  'Liquor Burnt': 'احتراق المشروبات الكحولية',
  'Catalogue of American patents issued in 1844': 'براءات الاختراع الأمريكية لعام ١٨٤٤'
};

try {
  localStorage.removeItem('sciam-v1');
} catch {}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// --- Reading progress ---
function readID(t) {
  let s = String(t || '');
  try {
    s = decodeURIComponent(s);
  } catch {}
  return s
    .replace(/^https?:\/\/en\.wikisource\.org\/wiki\//i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC')
    .toLowerCase();
}

const readSet = new Set();
for (const k of [READ_KEY, ...LEGACY_READ_KEYS]) {
  try {
    for (const t of JSON.parse(localStorage.getItem(k) || '[]')) {
      readSet.add(readID(t));
    }
  } catch {}
}

function persistRead() {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...readSet]));
    for (const oldKey of LEGACY_READ_KEYS) {
      localStorage.removeItem(oldKey);
    }
    return true;
  } catch {
    return false;
  }
}

persistRead();

// --- Persistent image IDs (capped) ---
try {
  const parsed = JSON.parse(localStorage.getItem(IMAGE_IDS_STORAGE) || '[]');
  if (Array.isArray(parsed)) {
    persistentSeen = parsed.slice(-MAX_PERSISTENT_IMAGES);
  }
} catch {}

function hasPersistentImage(val) {
  return persistentSeen.includes(val);
}

function addPersistentImage(val) {
  if (!persistentSeen.includes(val)) {
    persistentSeen.push(val);
    if (persistentSeen.length > MAX_PERSISTENT_IMAGES) {
      persistentSeen = persistentSeen.slice(-MAX_PERSISTENT_IMAGES);
    }
    try {
      localStorage.setItem(IMAGE_IDS_STORAGE, JSON.stringify(persistentSeen));
    } catch {}
  }
}

// --- API key loading (sessionStorage preferred, legacy localStorage supported) ---
(function initAiKey() {
  let fromLocal = '';
  let fromSession = '';
  try {
    fromSession = sessionStorage.getItem(KEY_STORAGE) || '';
  } catch {}
  try {
    fromLocal = localStorage.getItem(KEY_STORAGE) || '';
  } catch {}

  if (fromSession) {
    aiKey = fromSession;
    $('aiState').textContent = 'تم استعادة المفتاح المحفوظ لهذه الجلسة.';
  } else if (fromLocal) {
    aiKey = fromLocal;
    $('aiRemember').checked = true;
    $('aiState').textContent = 'تم استعادة المفتاح المحفوظ محلياً.';
  }

  const modelSelect = $('aiModel');
  try {
    const saved = localStorage.getItem(MODEL_STORAGE);
    if (saved && saved !== 'openrouter/free' && saved.endsWith(':free')) {
      modelSelect.add(new Option(saved, saved));
      modelSelect.value = saved;
    }
  } catch {}
})();

// --- Wikisource helpers ---
async function api(p) {
  const u =
    host +
    '/w/api.php?' +
    new URLSearchParams({
      ...p,
      origin: '*',
      format: 'json',
      formatversion: '2',
      maxage: '0',
      smaxage: '0'
    });
  const r = await fetch(u, { cache: 'no-store', credentials: 'omit' });
  if (!r.ok) throw Error('HTTP ' + r.status);
  const j = await r.json();
  if (j.error) throw Error(j.error.info);
  return j;
}

async function parse(t) {
  const j = await api({ action: 'parse', page: t, prop: 'text', redirects: '1' });
  const d = new DOMParser().parseFromString(j.parse.text, 'text/html');
  return d.querySelector('.mw-parser-output') || d.body;
}

function url(t) {
  return wiki + encodeURIComponent(t.replaceAll(' ', '_')).replaceAll('%2F', '/');
}

function linkTitle(a) {
  try {
    const u = new URL(a.getAttribute('href'), host);
    return u.origin === host && u.pathname.startsWith('/wiki/')
      ? decodeURIComponent(u.pathname.slice(6)).replaceAll('_', ' ')
      : '';
  } catch {
    return '';
  }
}

function status(t) {
  $('status').textContent = t;
}

function refreshArticleButtons() {
  const hasArticle = Boolean(article);
  $('copyArticle').hidden = !hasArticle;
  $('readMark').hidden = !selected || !hasArticle;
  $('readMark').textContent = readSet.has(readID(selected))
    ? '✓ تمت القراءة — إلغاء'
    : 'تحديد كمقروء';
}

function clear() {
  article = null;
  $('heading').textContent = '';
  $('body').textContent = '';
  $('photos').replaceChildren();
  refreshArticleButtons();
}

function renderIndex() {
  $('index').replaceChildren();
  const progress = document.createElement('small');
  progress.id = 'readProgress';
  const readCount = items.filter(x => readSet.has(readID(x.title))).length;
  progress.textContent = 'تمت قراءة ' + readCount + ' من ' + items.length;
  $('index').append(progress);

  const h = document.createElement('strong');
  h.textContent = 'موضوعات العدد';
  $('index').append(h);

  for (const x of items) {
    const b = document.createElement('button');
    b.type = 'button';
    const label = lang === 'ar' ? titleAr[x.label] || x.label : x.label;
    const isRead = readSet.has(readID(x.title));
    b.textContent = isRead ? '✓ ' + label : label;
    b.classList.toggle('on', selected === x.title);
    b.classList.toggle('read', isRead);
    b.onclick = () => openArticle(x.title);
    $('index').append(b);
  }
  refreshArticleButtons();
}

async function loadIssue() {
  const token = ++issueSeq;
  ++seq;
  clear();
  items = [];
  selected = '';
  renderIndex();

  const volNum = Math.max(1, Number($('vol').value) || 1);
  const issueNum = Math.max(1, Number($('issue').value) || 1);
  $('vol').value = String(volNum);
  $('issue').value = String(issueNum);

  issueTitle = 'Scientific American/Series 1/Volume ' + volNum + '/Issue ' + issueNum;
  const target = issueTitle;
  $('source').href = url(target);
  $('date').textContent = '';
  status('جلب فهرس العدد من الأرشيف…');

  try {
    const root = await parse(target);
    if (token !== issueSeq) return;
    const seen = new Set();
    for (const a of root.querySelectorAll('a[href]')) {
      const t = linkTitle(a);
      if (t.startsWith(target + '/') && !seen.has(t) && !a.classList.contains('new')) {
        seen.add(t);
        items.push({ title: t, label: a.textContent.trim() || t.split('/').pop() });
      }
    }
    const dt = root.textContent.match(
      /(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}/i
    );
    $('date').textContent = dt ? dt[0] : target.split('/').slice(-2).join(' · ');
    if (!items.length) {
      items = [{ title: target, label: 'العدد الكامل' }];
    }
    renderIndex();
    await openArticle(items[0].title);
  } catch (e) {
    if (token === issueSeq) {
      status(
        'تعذر جلب العدد: ' +
          e.message +
          '. قد لا يكون مفهرساً. جرّب المصدر الأصلي أو إعادة الجلب.'
      );
    }
  }
}

async function openArticle(t) {
  const token = ++seq;
  selected = t;
  clear();
  renderIndex();
  $('source').href = url(t);
  status('جلب المقال والصور…');

  try {
    const root = await parse(t);
    if (token !== seq) return;
    root
      .querySelectorAll(
        '.ws-header,.ws-footer,.header-template,.licenseContainer,.mw-editsection,.noprint,.navbox,script,style,.navigation-not-searchable'
      )
      .forEach(n => n.remove());

    const section = root.querySelector('.prp-pages-output') || root;
    const images = [];
    for (const im of section.querySelectorAll('img')) {
      try {
        const u = new URL(im.getAttribute('src'), host);
        if (
          u.protocol === 'https:' &&
          u.hostname === 'upload.wikimedia.org' &&
          Number(im.getAttribute('width') || 200) >= 100 &&
          !u.pathname.includes('.svg')
        ) {
          images.push(u.href);
        }
      } catch {}
    }

    const copy = section.cloneNode(true);
    copy.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
    copy.querySelectorAll('p,div.poem,li,h2,h3,h4').forEach(n => n.append('\n\n'));
    const text = copy.textContent
      .trim()
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n');
    if (!text) throw Error('لا يوجد نص قابل للقراءة');

    article = {
      text,
      images: [...new Set(images)],
      label: items.find(x => x.title === t)?.label || t.split('/').pop()
    };
    await show();
  } catch (e) {
    if (token === seq) status('تعذر جلب المقال: ' + e.message);
  }
}

async function show() {
  if (!article) return;
  if (aiArticle !== selected) {
    aiArticle = selected;
    aiHistory = [];
    $('chatLog').replaceChildren();
  }

  refreshArticleButtons();
  const token = ++seq;
  const a = article;
  $('heading').textContent = lang === 'ar' ? titleAr[a.label] || a.label : a.label;
  $('photos').replaceChildren();

  for (const src of a.images) {
    const im = document.createElement('img');
    im.src = src;
    im.alt = 'صورة من الأرشيف';
    im.referrerPolicy = 'no-referrer';
    $('photos').append(im);
  }
  const note = document.createElement('small');
  note.textContent = a.images.length ? 'صور من صفحة المصدر' : 'لا توجد صورة في النص المفهرس';
  $('photos').append(note);

  $('body').dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('body').textContent = a.text;
  status('');

  if (lang === 'ar') {
    await translateAI(a, token);
    if (article === a && aiArticle === selected) findPics();
  } else {
    findPics();
  }
}

// --- OpenRouter AI ---
async function aiCall(messages) {
  if (!aiKey) throw Error('أدخل مفتاح OpenRouter في الإعدادات أولاً');
  const select = $('aiModel');
  let models = [
    select.value,
    'openrouter/free',
    ...Array.from(select.options, o => o.value).filter(x => x.endsWith(':free'))
  ];
  models = [...new Set(models)];

  if (models.length < 3) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/models');
      const j = await r.json();
      models = [
        ...new Set([
          ...models,
          ...(j.data || [])
            .filter(
              m =>
                m.id.endsWith(':free') &&
                Number(m.pricing?.prompt) === 0 &&
                Number(m.pricing?.completion) === 0
            )
            .map(m => m.id)
        ])
      ];
    } catch {}
  }

  let last = '';
  for (const model of models.slice(0, 5)) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + aiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ model, messages }),
        signal: AbortSignal.timeout(60000)
      });
      const j = await r.json();
      const answer = j.choices?.[0]?.message?.content;
      if (r.ok && !j.error && answer) {
        $('aiState').textContent = 'النموذج المستخدم: ' + (j.model || model);
        return answer;
      }
      const code = Number(j.error?.code) || r.status;
      last = 'OpenRouter ' + code + ': ' + (j.error?.message || 'لم يرجع النموذج نصاً');
      if (![429, 408, 502, 503, 504, 404].includes(code)) {
        throw Object.assign(new Error(last), { fatal: true });
      }
      $('aiState').textContent = 'تعذر النموذج ' + model + '، تجربة نموذج مجاني آخر…';
      const wait = Number(r.headers.get('Retry-After'));
      if (wait > 0 && wait <= 10) {
        await new Promise(resolve => setTimeout(resolve, wait * 1000));
      }
    } catch (e) {
      if (e.fatal) throw e;
      last = e.message;
    }
  }
  throw Error(last + ' — تعذرت النماذج المجانية المتاحة؛ قد يكون الحد على الحساب بأكمله. حاول لاحقاً.');
}

async function translateAI(a, token) {
  if (!aiKey) {
    status('أدخل مفتاح OpenRouter في إعدادات المساعد الذكي لتفعيل الترجمة.');
    return;
  }
  status('جاري الترجمة بالذكاء الاصطناعي…');
  let remaining = a.text;
  const parts = [];
  while (remaining.length) {
    let n = remaining.length <= 5000 ? remaining.length : remaining.lastIndexOf('\n', 5000);
    if (n < 100 && remaining.length > 5000) n = remaining.lastIndexOf(' ', 5000);
    if (n < 1) n = Math.min(5000, remaining.length);
    parts.push(remaining.slice(0, n));
    remaining = remaining.slice(n).trimStart();
  }

  const done = [];
  try {
    for (let i = 0; i < parts.length; i++) {
      if (token !== seq) return;
      status('ترجمة بالذكاء الاصطناعي ' + (i + 1) + ' / ' + parts.length);
      const translated = await aiCall([
        {
          role: 'system',
          content:
            'أنت مترجم محترف متخصص في تاريخ العلوم والهندسة في القرن التاسع عشر. ترجم النص الإنجليزي كاملاً إلى العربية الفصحى الطبيعية الدقيقة، دون تلخيص أو حذف أو إضافة. حافظ على ترتيب الفقرات والأسماء والأرقام والوحدات والمصطلحات التاريخية. لا تصحح آراء المؤلف التاريخية ولا تضف تعليقات. أخرج الترجمة فقط.'
        },
        {
          role: 'user',
          content: 'عنوان المقال: ' + a.label + '\nالنص المطلوب ترجمته:\n' + parts[i]
        }
      ]);
      if (token !== seq) return;
      done.push(translated);
      $('body').dir = 'rtl';
      $('body').textContent =
        done.join('\n\n') + (i < parts.length - 1 ? '\n\n[بقية المقال قيد الترجمة]' : '');
    }
    status('ترجمة بالذكاء الاصطناعي — غير مراجعة بشرياً');
  } catch (e) {
    if (token === seq) {
      $('body').textContent = done.length
        ? done.join('\n\n') + '\n\n— النص المتبقي بالإنجليزية —\n' + parts.slice(done.length).join('\n\n')
        : a.text;
      status('تعذرت الترجمة الكاملة: ' + e.message + ' — يمكنك إعادة المحاولة.');
    }
  }
}

async function findPics() {
  if (!article) return;
  const a = article;
  const t = ++imageRun;
  const key = selected;
  const seen = imageSeen.get(key) || new Set();
  const queries = imageQueries.get(key) || [];
  imageSeen.set(key, seen);
  imageQueries.set(key, queries);

  $('photos').querySelectorAll('.alternative').forEach(n => n.remove());
  const n = document.createElement('small');
  n.className = 'alternative';
  n.textContent = 'البحث عن صور جديدة مرتبطة بمضمون المقال…';
  $('photos').append(n);

  try {
    let query = a.label;
    const words = a.text.match(/[A-Za-z]{5,}/g) || [];
    const freq = {};
    for (let w of words) {
      w = w.toLowerCase();
      if (
        !/^(which|their|there|these|those|would|should|could|about|other|being|where|after|before|under|through|between|having|great|first|every|years|among|without)$/.test(
          w
        )
      ) {
        freq[w] = (freq[w] || 0) + 1;
      }
    }
    const terms = Object.keys(freq).sort((x, y) => freq[y] - freq[x]);
    if (queries.length) {
      const idx = (queries.length - 1) % Math.max(1, terms.length);
      query = terms.slice(idx, idx + 2).join(' ') || a.label;
    }

    if (aiKey) {
      try {
        query =
          (
            await aiCall([
              {
                role: 'system',
                content:
                  'Return only one short English Wikimedia Commons search query naming concrete visual subjects, historically appropriate to 1845 when possible. Avoid generic magazine titles, abstract concepts and previous queries. No quotes.'
              },
              {
                role: 'user',
                content: a.label + '\n' + a.text.slice(0, 6000) + '\nPrevious queries: ' + queries.join('; ')
              }
            ])
          )
            .trim()
            .slice(0, 180) || query;
      } catch {}
    }

    queries.push(query);
    const candidates = [];
    for (const q of [...new Set([query, a.label, terms.slice(0, 2).join(' ')])].filter(Boolean)) {
      const u =
        'https://commons.wikimedia.org/w/api.php?' +
        new URLSearchParams({
          action: 'query',
          generator: 'search',
          gsrsearch: q + ' filetype:bitmap',
          gsrnamespace: '6',
          gsrlimit: '50',
          prop: 'imageinfo',
          iiprop: 'url|extmetadata',
          iiurlwidth: '600',
          format: 'json',
          origin: '*'
        });
      const r = await fetch(u, { cache: 'no-store' });
      const j = await r.json();
      if (t !== imageRun || article !== a) return;
      for (const p of Object.values(j.query?.pages || {})) {
        const info = p.imageinfo?.[0];
        if (
          info?.thumburl &&
          !seen.has(p.pageid) &&
          !hasPersistentImage(key + '|' + p.pageid) &&
          !hasPersistentImage(key + '|' + info.url) &&
          !candidates.some(x => x.pageid === p.pageid)
        ) {
          candidates.push(p);
        }
      }
      if (candidates.length >= 12) break;
    }

    if (t !== imageRun || article !== a) return;
    let chosen = candidates.slice(0, 2);

    if (aiKey && candidates.length) {
      try {
        const answer = await aiCall([
          {
            role: 'system',
            content:
              'Select up to two image IDs whose titles are clearly relevant to the article. Prefer historical depictions. Return only a JSON array of numeric IDs. Return [] if none is suitable.'
          },
          {
            role: 'user',
            content:
              a.label +
              '\n' +
              a.text.slice(0, 4500) +
              '\n' +
              JSON.stringify(candidates.map(p => ({ id: p.pageid, title: p.title })))
          }
        ]);
        const ids = JSON.parse(answer.replace(/^```(?:json)?\s*|\s*```$/g, ''));
        if (Array.isArray(ids)) {
          chosen = ids
            .map(id => candidates.find(p => p.pageid === Number(id)))
            .filter(Boolean)
            .slice(0, 2);
        }
      } catch {}
    }

    if (t !== imageRun || article !== a) return;
    chosen = [...new Map(chosen.map(p => [p.pageid, p])).values()].filter(
      p =>
        !seen.has(p.pageid) &&
        !hasPersistentImage(key + '|' + p.pageid) &&
        !hasPersistentImage(key + '|' + p.imageinfo[0].url)
    );

    n.remove();
    if (!chosen.length) {
      n.textContent = 'لا توجد صور جديدة مناسبة في نتائج البحث الحالية.';
      $('photos').append(n);
      return;
    }

    for (const p of chosen) {
      seen.add(p.pageid);
      addPersistentImage(key + '|' + p.pageid);
      addPersistentImage(key + '|' + p.imageinfo[0].url);
      const info = p.imageinfo[0];
      const fig = document.createElement('figure');
      const im = document.createElement('img');
      const cap = document.createElement('figcaption');
      const link = document.createElement('a');
      fig.className = 'alternative';
      im.src = info.thumburl;
      im.alt = p.title;
      im.referrerPolicy = 'no-referrer';
      link.href = info.descriptionurl;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = p.title.replace('File:', '');
      cap.append('صورة توضيحية بديلة — ', link);
      fig.append(im, cap);
      $('photos').append(fig);
    }
  } catch (e) {
    if (article === a) n.textContent = 'تعذر البحث عن الصور: ' + e.message;
  }
}

function logChat(who, text) {
  const p = document.createElement('p');
  p.textContent = who + ': ' + text;
  $('chatLog').append(p);
}

function setLanguage(l) {
  lang = l;
  $('ar').classList.toggle('on', l === 'ar');
  $('en').classList.toggle('on', l === 'en');
  renderIndex();
  if (article) show();
}

// --- Event bindings ---
$('ar').onclick = () => setLanguage('ar');
$('en').onclick = () => setLanguage('en');
$('load').onclick = loadIssue;
$('next').onclick = () => {
  const cur = Math.max(1, Number($('issue').value) || 1);
  $('issue').value = String(cur + 1);
  loadIssue();
};
$('retry').onclick = () => (selected ? openArticle(selected) : loadIssue());
$('toggle').onclick = () => {
  const h = !$('index').hidden;
  $('index').hidden = h;
  $('layout').style.gridTemplateColumns = h ? '1fr' : '';
};

$('aiModel').onchange = () => {
  try {
    localStorage.setItem(MODEL_STORAGE, $('aiModel').value);
  } catch {}
};

$('aiConnect').onclick = async () => {
  const entered = $('aiKey').value.trim();
  if (entered) aiKey = entered;
  const remember = $('aiRemember').checked;
  try {
    if (aiKey) {
      sessionStorage.setItem(KEY_STORAGE, aiKey);
      if (remember) localStorage.setItem(KEY_STORAGE, aiKey);
      else localStorage.removeItem(KEY_STORAGE);
    }
  } catch {}
  $('aiKey').value = '';
  $('aiState').textContent = 'جلب النماذج…';

  const modelSelect = $('aiModel');
  const previous = modelSelect.value;

  try {
    if (!aiKey) throw Error('أدخل المفتاح');
    const r = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { Authorization: 'Bearer ' + aiKey }
    });
    if (!r.ok) throw Error('HTTP ' + r.status);
    const j = await r.json();
    modelSelect.replaceChildren(new Option('اختيار نموذج مجاني تلقائياً', 'openrouter/free'));
    for (const m of j.data || []) {
      if (
        m.id.endsWith(':free') &&
        Number(m.pricing?.prompt) === 0 &&
        Number(m.pricing?.completion) === 0
      ) {
        modelSelect.add(new Option(m.name, m.id));
      }
    }
    if ([...modelSelect.options].some(o => o.value === previous)) {
      modelSelect.value = previous;
    }
    $('aiState').textContent = 'تم تحميل قائمة النماذج؛ يتم اختبار المفتاح عند أول طلب.';
    if (article && lang === 'ar' && aiKey) {
      translateAI(article, ++seq);
    }
  } catch (e) {
    $('aiState').textContent = e.message;
  }
};

$('aiForget').onclick = () => {
  aiKey = '';
  $('aiRemember').checked = false;
  try {
    sessionStorage.removeItem(KEY_STORAGE);
    localStorage.removeItem(KEY_STORAGE);
  } catch {}
  $('aiKey').value = '';
  $('aiState').textContent = 'تم حذف المفتاح من ذاكرة التطبيق.';
};

$('aiPics').onclick = () => findPics();

$('aiTranslate').onclick = () => {
  if (!article) return;
  lang = 'ar';
  $('ar').classList.add('on');
  $('en').classList.remove('on');
  $('heading').textContent = titleAr[article.label] || article.label;
  $('body').dir = 'rtl';
  renderIndex();
  translateAI(article, ++seq);
};

$('aiReset').onclick = () => {
  aiHistory = [];
  $('chatLog').replaceChildren();
};

$('aiSend').onclick = async () => {
  const q = $('aiQuestion').value.trim();
  if (!q || !article) return;
  const a = article;
  const b = $('aiSend');
  b.disabled = true;
  $('aiQuestion').value = '';
  logChat('أنت', q);
  try {
    const msg = { role: 'user', content: q };
    const answer = await aiCall([
      {
        role: 'system',
        content:
          'أجب بالعربية عن المقال التاريخي التالي. ميّز نص المصدر عن المعرفة الحديثة ولا تخترع حقائق. المقال: ' +
          a.label +
          '\n' +
          a.text
      },
      ...aiHistory,
      msg
    ]);
    if (article === a) {
      aiHistory.push(msg, { role: 'assistant', content: answer });
      logChat('المساعد', answer);
    }
  } catch (e) {
    logChat('خطأ', e.message);
  } finally {
    b.disabled = false;
  }
};

$('readMark').onclick = () => {
  if (!article || !selected) return;
  const id = readID(selected);
  if (readSet.has(id)) readSet.delete(id);
  else readSet.add(id);
  const ok = persistRead();
  renderIndex();
  if (!ok) status('تعذر حفظ تقدم القراءة في المتصفح.');
};

$('copyArticle').onclick = async () => {
  if (!article) return;
  const value = $('heading').textContent + '\n\n' + $('body').textContent;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    field.setSelectionRange(0, value.length);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    field.remove();
    if (!ok) {
      $('copyArticle').textContent = 'تعذر النسخ';
      return;
    }
  }
  $('copyArticle').textContent = '✓ تم النسخ';
  setTimeout(() => {
    $('copyArticle').textContent = 'نسخ المقال';
  }, 1800);
};

$('backupRead').onclick = () => {
  const blob = new Blob([JSON.stringify([...readSet])], { type: 'application/json' });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = 'scientific-american-reading.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};

$('restoreRead').onclick = () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data) || !data.every(x => typeof x === 'string')) throw Error();
      for (const x of data) readSet.add(readID(x));
      const ok = persistRead();
      renderIndex();
      status(ok ? 'تمت استعادة تقدم القراءة' : 'تمت الاستعادة مؤقتاً فقط');
    } catch {
      status('تعذر قراءة ملف تقدم القراءة');
    }
  };
  input.click();
};

// --- Initial load ---
setLanguage(aiKey ? 'ar' : 'en');
loadIssue();
