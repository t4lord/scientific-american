'use strict';

const FIELDS = {
  birds: {
    icon: '🦅',
    color: '#60a5fa',
    name: 'الطيور',
    desc: 'توثيق أنواع الطيور، مواطنها الطبيعية، غذائها، وخصائصها المميزة.',
    starterGroups: ['طيور جارحة', 'طيور مغردة', 'طيور مائية'],
    suggestions: ['الصقر الحر', 'الهدهد', 'البلبل', 'النورس', 'البومة البيضاء', 'طائر الفلامنجو'],
    titleLabel: 'اسم الطائر *',
    smartFields: [
      { key: 'habitat', label: 'الموطن / البيئة', placeholder: 'مثال: الجبال، السواحل…' },
      { key: 'diet', label: 'الغذاء', placeholder: 'مثال: الحبوب، الأسماك…' },
      { key: 'feature', label: 'صفة مميزة', placeholder: 'مثال: الهجرة الموسمية…' }
    ]
  },
  minerals: {
    icon: '💎',
    color: '#a78bfa',
    name: 'المعادن والأحجار',
    desc: 'استكشاف الأحجار الكريمة والمعادن الطبيعية وأماكن تواجدها واستخداماتها.',
    starterGroups: ['أحجار كريمة', 'معادن طبيعية', 'صخور نادرة'],
    suggestions: ['الفيروز', 'الكوارتز', 'العقيق اليماني', 'الزمرد', 'اللازورد', 'البيريت'],
    titleLabel: 'اسم المعدن أو الحجر *',
    smartFields: [
      { key: 'color', label: 'اللون / البريق', placeholder: 'مثال: أزرق شفاف…' },
      { key: 'origin', label: 'أماكن التواجد', placeholder: 'مثال: البراكين، الجبال…' },
      { key: 'usage', label: 'الاستخدام', placeholder: 'مثال: الحلي، الصناعة…' }
    ]
  },
  plants: {
    icon: '🌺',
    color: '#34d399',
    name: 'النباتات والزهور',
    desc: 'جمع معلومات عن الزهور والنباتات، مواسمها، فوائدها، وطرق العناية بها.',
    starterGroups: ['زهور برية', 'نباتات عطرية', 'أشجار وشجيرات'],
    suggestions: ['الخزامى', 'الياسمين', 'السدر', 'الأقحوان', 'الصبار', 'شجرة الزيتون'],
    titleLabel: 'اسم النبات أو الزهرة *',
    smartFields: [
      { key: 'season', label: 'الموسم / المناخ', placeholder: 'مثال: الربيع، صحراوي…' },
      { key: 'benefit', label: 'الفائدة', placeholder: 'مثال: عطرية، طبية…' },
      { key: 'care', label: 'طريقة العناية', placeholder: 'مثال: شمس مباشرة وري معتدل…' }
    ]
  },
  coins: {
    icon: '🪙',
    color: '#fbbf24',
    name: 'العملات',
    desc: 'أرشفة العملات التاريخية والورقية والتذكارية، دولها، وعصورها.',
    starterGroups: ['عملات إسلامية وتاريخية', 'عملات ورقية', 'عملات تذكارية'],
    suggestions: ['الدينار الأموي', 'الريال الفضي ١٣٥٤هـ', 'الدرهم العباسي', 'جنيه ذهبي', 'قرش تاريخي'],
    titleLabel: 'اسم العملة أو الفئة *',
    smartFields: [
      { key: 'country', label: 'الدولة / العهد', placeholder: 'مثال: الدولة الأموية، السعودية…' },
      { key: 'year', label: 'السنة / التاريخ', placeholder: 'مثال: ١٣٧٩هـ…' },
      { key: 'material', label: 'المعدن / الخامة', placeholder: 'مثال: فضة، ذهب، ورق…' }
    ]
  },
  inventions: {
    icon: '💡',
    color: '#f59e0b',
    name: 'الاختراعات',
    desc: 'توثيق الاختراعات والاكتشافات العلمية، مخترعيها، وأثرها في حياتنا.',
    starterGroups: ['اختراعات علمية', 'تقنيات حديثة', 'ابتكارات طبية وهندسية'],
    suggestions: ['القمرة المظلمة', 'الإسطرلاب', 'المطبعة', 'المجهر', 'البطارية', 'المصباح الكهربائي'],
    titleLabel: 'اسم الاختراع *',
    smartFields: [
      { key: 'inventor', label: 'المخترع', placeholder: 'مثال: ابن الهيثم…' },
      { key: 'year', label: 'سنة الاختراع', placeholder: 'مثال: ١٩٠٣م…' },
      { key: 'impact', label: 'الأهمية والأثر', placeholder: 'مثال: أحدث نقلة في الاتصالات…' }
    ]
  },
  marine: {
    icon: '🐋',
    color: '#22d3ee',
    name: 'الكائنات البحرية',
    desc: 'التعرف على الكائنات البحرية من أسماك وشعاب مرجانية وثدييات بحرية.',
    starterGroups: ['أسماك', 'شعاب مرجانية ورخويات', 'ثدييات بحرية'],
    suggestions: ['الدلفين', 'فرس البحر', 'الأخطبوط', 'سمكة المهرج', 'السلحفاة البحرية', 'المرجان الأحمر'],
    titleLabel: 'اسم الكائن البحري *',
    smartFields: [
      { key: 'habitat', label: 'الموطن / العمق', placeholder: 'مثال: البحر الأحمر، المياه العميقة…' },
      { key: 'diet', label: 'الغذاء', placeholder: 'مثال: العوالق، الأسماك الصغيرة…' },
      { key: 'feature', label: 'معلومة مميزة', placeholder: 'مثال: يتوهج في الظلام…' }
    ]
  },
  landmarks: {
    icon: '🏛️',
    color: '#fb923c',
    name: 'المعالم التاريخية',
    desc: 'توثيق القلاع والمساجد والآثار والمعالم الحضارية عبر التاريخ.',
    starterGroups: ['قلاع وحصون', 'مساجد وآثار إسلامية', 'معالم حضارية قديمة'],
    suggestions: ['مدائن صالح', 'قصر المصمك', 'الدرعية التاريخية', 'قلعة مارد', 'بئر هداج'],
    titleLabel: 'اسم المعلم *',
    smartFields: [
      { key: 'location', label: 'المدينة / الدولة', placeholder: 'مثال: العلا، السعودية…' },
      { key: 'era', label: 'الحقبة / التاريخ', placeholder: 'مثال: القرن الأول الهجري…' },
      { key: 'fame', label: 'سبب الشهرة', placeholder: 'مثال: العمارة النبطية…' }
    ]
  },
  aircraft: {
    icon: '✈️',
    color: '#38bdf8',
    name: 'الطائرات',
    desc: 'جمع بطاقات الطائرات المدنية والتاريخية والمروحية ومواصفاتها.',
    starterGroups: ['طائرات مدنية', 'طائرات تاريخية', 'طائرات مروحية وشراعية'],
    suggestions: ['بوينغ ٧٤٧', 'إيرباص A380', 'كونكورد', 'طائرة الأخوين رايت', 'طائرة DC-3'],
    titleLabel: 'طراز الطائرة *',
    smartFields: [
      { key: 'maker', label: 'الشركة / الدولة', placeholder: 'مثال: بوينغ، إيرباص…' },
      { key: 'year', label: 'سنة الظهور', placeholder: 'مثال: ١٩٦٩م…' },
      { key: 'category', label: 'التصنيف', placeholder: 'مثال: نفاثة طويلة المدى…' }
    ]
  }
};

const LEVELS = [
  { id: 'beginner', label: 'مبتدئ', icon: '🌱', min: 0, msg: 'بداية رائعة! كل بطاقة تضيفها تبني موسوعتك الخاصة.' },
  { id: 'explorer', label: 'مستكشف', icon: '🧭', min: 5, msg: 'أصبحت مستكشفاً نشطاً! واصل جمع الاكتشافات الجديدة.' },
  { id: 'researcher', label: 'باحث', icon: '🔬', min: 15, msg: 'تم فتح ميزة مشاركة موسوعتك مع بقية الأعضاء!' },
  { id: 'expert', label: 'خبير', icon: '🏆', min: 30, msg: 'وصلت لأعلى رتبة! يمكنك الآن فتح مجال ثانٍ في موسوعتك.' }
];

const el = id => document.getElementById(id);

let currentUser = localStorage.getItem('waraq_user') || '';
let currentPin = localStorage.getItem('waraq_user_pin') || '';
let adminPin = (() => {
  const lsPin = localStorage.getItem('waraq_admin_pin') || '';
  const exp = Number(localStorage.getItem('waraq_admin_pin_exp') || '0');
  if (lsPin && exp > Date.now()) return lsPin;
  return sessionStorage.getItem('waraq_admin_pin') || '';
})();

let state = {
  profile: null,
  groups: [],
  items: [],
  level: LEVELS[0],
  dailyUsed: 0,
  dailyLimit: 2,
  isAdmin: false,
  activeFieldId: null,
  activeGroupId: null,
  readOnlyOwner: null,
  pendingFieldId: null,
  pendingIsSecondary: false,
  editingItemId: null,
  pendingPhotoBlob: null,
  existingPhotoKey: null,
  photoRemoved: false,
  suggestionIdx: 0,
  lastRank: null
};

function authHeaders(extra = {}) {
  const h = { ...extra };
  if (currentUser && currentPin) {
    h['X-User-Name'] = encodeURIComponent(currentUser);
    h['X-User-Pin'] = currentPin;
  }
  if (adminPin) {
    h['X-Admin-Pin'] = adminPin;
  }
  return h;
}

function setThemeColor(hex) {
  document.documentElement.style.setProperty('--accent', hex || '#d4ab5a');
}

function showSection(id) {
  for (const s of ['enc-login-view', 'enc-status-view', 'enc-onboarding-view', 'enc-workspace']) {
    el(s).hidden = s !== id;
  }
}

function openModal(id) { el(id).hidden = false; }
function closeModal(id) { el(id).hidden = true; }

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.onclick = () => closeModal(btn.getAttribute('data-close'));
});

document.querySelectorAll('.enc-modal-backdrop').forEach(backdrop => {
  backdrop.onclick = e => {
    if (e.target === backdrop) backdrop.hidden = true;
  };
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.enc-modal-backdrop:not([hidden])').forEach(m => { m.hidden = true; });
  }
});

function toast(msg, isError = false) {
  const wrap = el('enc-toasts');
  const node = document.createElement('div');
  node.className = 'enc-toast' + (isError ? ' error' : '');
  node.textContent = msg;
  wrap.append(node);
  setTimeout(() => node.remove(), 3200);
}

function askDialog({ title, msg = '', inputValue = null, confirmText = 'تأكيد', danger = false }) {
  return new Promise(resolve => {
    el('enc-dialog-title').textContent = title;
    el('enc-dialog-msg').textContent = msg;
    el('enc-dialog-msg').hidden = !msg;
    const inp = el('enc-dialog-input');
    inp.hidden = inputValue === null;
    if (inputValue !== null) {
      inp.value = inputValue;
      setTimeout(() => inp.focus(), 40);
    }
    const okBtn = el('enc-dialog-ok');
    okBtn.textContent = confirmText;
    okBtn.className = danger ? 'enc-danger-btn' : 'enc-primary-btn';

    const done = val => {
      closeModal('enc-dialog');
      resolve(val);
    };
    okBtn.onclick = () => done(inputValue !== null ? inp.value.trim() : true);
    el('enc-dialog-cancel').onclick = () => done(null);
    inp.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        okBtn.click();
      }
    };
    openModal('enc-dialog');
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function levelInfo(count) {
  let lv = LEVELS[0];
  for (const candidate of LEVELS) {
    if (count >= candidate.min) lv = candidate;
  }
  return lv;
}

function isDailyLimitReached() {
  return !state.readOnlyOwner && state.dailyUsed >= state.dailyLimit;
}

function normalizeTitle(str) {
  return String(str || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function maybeCelebrateLevelUp(newLevel) {
  if (state.readOnlyOwner) return;
  const rank = LEVELS.findIndex(l => l.id === newLevel.id) + 1;
  if (state.lastRank !== null && rank > state.lastRank) {
    el('enc-levelup-icon').textContent = newLevel.icon;
    el('enc-levelup-title').textContent = newLevel.label;
    el('enc-levelup-msg').textContent = newLevel.msg;
    const conf = document.querySelector('#enc-levelup .enc-confetti');
    conf.replaceChildren();
    ['✨', '🌟', '🎉', '⭐', '🎊'].forEach((sym, i) => {
      const s = document.createElement('span');
      s.textContent = sym;
      s.style.right = `${10 + i * 20}%`;
      s.style.animationDelay = `${i * 0.25}s`;
      conf.append(s);
    });
    openModal('enc-levelup');
  }
  state.lastRank = rank;
}

async function loadMyEncyclopedia() {
  if (!currentUser || !currentPin) {
    el('enc-user-meta').hidden = true;
    showSection('enc-login-view');
    return;
  }
  try {
    const res = await fetch('/api/encyclopedia/me', { headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      el('enc-user-meta').hidden = true;
      showSection('enc-login-view');
      return;
    }
    if (res.status === 403) {
      el('enc-user-meta').hidden = true;
      el('enc-status-msg').textContent = data.error || 'الحساب بانتظار موافقة المدير.';
      showSection('enc-status-view');
      return;
    }
    if (!res.ok || !data.ok) {
      el('enc-status-msg').textContent = data.error || 'تعذر تحميل الموسوعة.';
      showSection('enc-status-view');
      return;
    }

    state.profile = data.profile;
    state.groups = data.groups || [];
    state.items = data.items || [];
    state.dailyUsed = Number(data.dailyUsed || 0);
    state.dailyLimit = Number(data.dailyLimit || 2);
    state.level = levelInfo(state.items.length);
    state.isAdmin = Boolean(data.isAdmin);
    state.readOnlyOwner = null;

    el('enc-user-meta').hidden = false;
    el('enc-username-badge').textContent = currentUser;

    if (!state.profile) {
      setThemeColor('#d4ab5a');
      renderOnboarding(false);
    } else {
      maybeCelebrateLevelUp(state.level);
      if (!state.activeFieldId || (state.activeFieldId !== state.profile.field_id && state.activeFieldId !== state.profile.secondary_field_id)) {
        state.activeFieldId = state.profile.field_id;
      }
      renderWorkspace();
    }
  } catch {
    el('enc-status-msg').textContent = 'تعذر الاتصال بالخادم.';
    showSection('enc-status-view');
  }
}

function renderOnboarding(isSecondary) {
  showSection('enc-onboarding-view');
  el('enc-onb-title').textContent = isSecondary ? 'اختر مجالك الثاني (مكافأة خبير)' : 'ابدأ رحلتك كمستكشف';
  el('enc-onb-sub').textContent = isSecondary
    ? 'بفضل وصولك لمستوى خبير، يمكنك الآن فتح موسوعة جديدة إلى جانب موسوعتك الأولى.'
    : 'اختر مجالاً واحداً تحبه، وابنِ موسوعتك الخاصة بطاقةً بعد بطاقة.';
  el('enc-onb-note').hidden = isSecondary;

  const grid = el('enc-fields-grid');
  grid.replaceChildren();
  Object.entries(FIELDS).forEach(([fieldId, def]) => {
    if (isSecondary && state.profile && (fieldId === state.profile.field_id || fieldId === state.profile.secondary_field_id)) {
      return;
    }
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'enc-field-card';
    card.style.setProperty('--card-accent', def.color);
    card.innerHTML = `
      <div class="enc-field-card-icon">${def.icon}</div>
      <div class="enc-field-card-name">${def.name}</div>
      <p>${def.desc}</p>
      <span class="enc-field-card-cta">استكشف المجال ←</span>
    `;
    card.onclick = () => openFieldConfirmModal(fieldId, isSecondary);
    grid.append(card);
  });
}

function openFieldConfirmModal(fieldId, isSecondary) {
  const def = FIELDS[fieldId];
  state.pendingFieldId = fieldId;
  state.pendingIsSecondary = isSecondary;
  setThemeColor(def.color);
  el('enc-field-modal-icon').textContent = def.icon;
  el('enc-field-modal-title').textContent = def.name;
  el('enc-field-modal-desc').textContent = def.desc;

  const gWrap = el('enc-field-modal-groups');
  gWrap.replaceChildren();
  def.starterGroups.forEach(g => {
    const s = document.createElement('span');
    s.className = 'enc-chip';
    s.textContent = g;
    gWrap.append(s);
  });

  const fWrap = el('enc-field-modal-fields');
  fWrap.replaceChildren();
  [def.titleLabel.replace(' *', ''), ...def.smartFields.map(f => f.label), 'ملاحظات إضافية'].forEach(lbl => {
    const s = document.createElement('span');
    s.className = 'enc-chip';
    s.textContent = lbl;
    fWrap.append(s);
  });

  el('enc-field-modal-warn').textContent = isSecondary
    ? 'سيُضاف هذا المجال إلى حسابك فوراً مع مجموعاته المبدئية.'
    : '⚠️ اختيارك نهائي ولا يمكن تغييره أو فتح مجال آخر إلا عند وصولك إلى مستوى «خبير» (٣٠ بطاقة).';
  openModal('enc-field-modal');
}

el('enc-confirm-field-btn').onclick = async () => {
  if (!state.pendingFieldId) return;
  const res = await fetch('/api/encyclopedia/choose-field', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ fieldId: state.pendingFieldId })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    toast(data.error || 'تعذر حفظ المجال.', true);
    return;
  }
  closeModal('enc-field-modal');
  state.activeFieldId = state.pendingFieldId;
  state.lastRank = 1;
  toast('تم إنشاء موسوعتك بنجاح!');
  await loadMyEncyclopedia();
};

function renderWorkspace() {
  showSection('enc-workspace');
  const readOnly = Boolean(state.readOnlyOwner);
  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  setThemeColor(def.color);

  el('enc-readonly-banner').hidden = !readOnly;
  if (readOnly) {
    el('enc-readonly-label').textContent = `أنت تتصفح موسوعة ${state.readOnlyOwner} (للقراءة فقط)`;
  }

  // Hero
  el('enc-hero-icon').textContent = def.icon;
  el('enc-hero-title').textContent = readOnly ? `موسوعة ${state.readOnlyOwner}` : `موسوعة ${currentUser}`;
  el('enc-hero-field').textContent = def.name;
  el('enc-hero-hint').textContent = getEncouragementLine();

  const lv = levelInfo(state.items.length);

  // 4-stage milestone path
  const msWrap = el('enc-milestones');
  msWrap.replaceChildren();
  LEVELS.forEach(m => {
    const reached = state.items.length >= m.min;
    const isCurrent = lv.id === m.id;
    const node = document.createElement('div');
    node.className = 'enc-milestone' + (reached ? ' reached' : '') + (isCurrent ? ' current' : '');
    node.innerHTML = `
      <span class="ms-icon">${m.icon}</span>
      <span class="ms-label">${m.label}</span>
      <span class="ms-min">${m.min === 0 ? 'البداية' : `${m.min}+ بطاقة`}</span>
    `;
    msWrap.append(node);
  });

  // Stats
  const activeGroups = state.groups.filter(g => g.field_id === state.activeFieldId);
  const photosCount = state.items.filter(it => Boolean(it.photo_key)).length;
  const remainingToday = Math.max(0, state.dailyLimit - state.dailyUsed);
  el('enc-stats').innerHTML = `
    <span class="enc-stat"><b>${state.items.length}</b> بطاقة موثقة</span>
    <span class="enc-stat"><b>${activeGroups.length}</b> مجموعات</span>
    <span class="enc-stat"><b>${photosCount}</b> صور</span>
    ${readOnly ? '' : `<span class="enc-stat${remainingToday === 0 ? ' is-limit' : ''}"><b>${remainingToday}/${state.dailyLimit}</b> متبقي اليوم</span>`}
  `;

  // Field switcher
  const switcher = el('enc-field-switcher');
  switcher.replaceChildren();
  if (state.profile?.secondary_field_id) {
    switcher.hidden = false;
    [state.profile.field_id, state.profile.secondary_field_id].forEach(fid => {
      const fdef = FIELDS[fid];
      if (!fdef) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'enc-field-tab' + (fid === state.activeFieldId ? ' active' : '');
      btn.textContent = `${fdef.icon} ${fdef.name}`;
      btn.onclick = () => {
        state.activeFieldId = fid;
        state.activeGroupId = null;
        renderWorkspace();
      };
      switcher.append(btn);
    });
  } else {
    switcher.hidden = true;
  }

  const unlockBtn = el('enc-unlock-second-btn');
  unlockBtn.hidden = readOnly || Boolean(state.profile?.secondary_field_id) || state.items.length < 30;
  unlockBtn.onclick = () => renderOnboarding(true);

  const shareBtn = el('enc-share-btn');
  if (!readOnly && state.profile) {
    shareBtn.hidden = false;
    if (state.items.length < 15) {
      shareBtn.className = 'enc-ghost-btn is-locked';
      shareBtn.textContent = '🔒 المشاركة (عند مستوى باحث)';
    } else if (state.profile.is_shared) {
      shareBtn.className = 'enc-ghost-btn is-shared';
      shareBtn.textContent = '🌐 المشاركة مفعّلة';
    } else {
      shareBtn.className = 'enc-ghost-btn';
      shareBtn.textContent = '🔒 خاصة — اضغط للمشاركة';
    }
  } else {
    shareBtn.hidden = true;
  }

  el('enc-fab').hidden = readOnly;
  renderGroupsSidebar(readOnly);
  renderSuggestion(readOnly);
  renderCardsArea(readOnly);
}

function getEncouragementLine() {
  const n = state.items.length;
  if (n === 0) return 'أضف أول بطاقة من الاستديو لتبدأ رحلتك!';
  if (n < 5) return `أضف ${5 - n} بطاقات لتصل إلى مستوى «مستكشف» 🧭`;
  if (n < 15) return `تبقى ${15 - n} بطاقات لفتح ميزة المشاركة ومستوى «باحث» 🔬`;
  if (n < 30) return `رائع! تبقى ${30 - n} بطاقات للوصول إلى رتبة «خبير» وفتح مجال ثانٍ 🏆`;
  return 'أنت خبير متمرّس! موسوعتك مصدر إلهام للجميع 🏆';
}

function renderGroupsSidebar(readOnly) {
  el('enc-add-group-btn').hidden = readOnly;
  const list = el('enc-groups-list');
  list.replaceChildren();
  const fieldGroups = state.groups.filter(g => g.field_id === state.activeFieldId);
  if (!fieldGroups.some(g => g.id === state.activeGroupId)) {
    state.activeGroupId = fieldGroups[0] ? fieldGroups[0].id : null;
  }
  fieldGroups.forEach(g => {
    const count = state.items.filter(it => it.group_id === g.id).length;
    const row = document.createElement('div');
    row.className = 'enc-group-row' + (g.id === state.activeGroupId ? ' active' : '');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enc-group-btn';
    btn.innerHTML = `<span class="g-name">${escapeHtml(g.name)}</span><span class="enc-group-count">${count}</span>`;
    btn.onclick = () => {
      state.activeGroupId = g.id;
      renderGroupsSidebar(readOnly);
      renderCardsArea(readOnly);
    };
    row.append(btn);

    if (!readOnly) {
      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'enc-icon-btn';
      renameBtn.title = 'تعديل الاسم';
      renameBtn.textContent = '✏️';
      renameBtn.onclick = async () => {
        const nextName = await askDialog({ title: 'تعديل اسم المجموعة', inputValue: g.name, confirmText: 'حفظ' });
        if (!nextName) return;
        const r = await fetch('/api/encyclopedia/groups', {
          method: 'PATCH',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ id: g.id, name: nextName })
        });
        if (r.ok) {
          toast('تم تعديل اسم المجموعة');
          await loadMyEncyclopedia();
        }
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'enc-icon-btn';
      delBtn.title = 'حذف المجموعة';
      delBtn.textContent = '🗑️';
      delBtn.onclick = async () => {
        const ok = await askDialog({
          title: `حذف مجموعة "${g.name}"؟`,
          msg: count ? `سيتم حذف ${count} بطاقة بداخلها أيضاً.` : '',
          confirmText: 'حذف',
          danger: true
        });
        if (!ok) return;
        const r = await fetch('/api/encyclopedia/groups', {
          method: 'DELETE',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ id: g.id })
        });
        if (r.ok) {
          if (state.activeGroupId === g.id) state.activeGroupId = null;
          toast('تم حذف المجموعة');
          await loadMyEncyclopedia();
        }
      };
      row.append(renameBtn, delBtn);
    }
    list.append(row);
  });
}

function renderSuggestion(readOnly) {
  const box = el('enc-suggestion');
  if (readOnly || !state.activeGroupId || isDailyLimitReached()) {
    box.hidden = true;
    return;
  }
  const def = FIELDS[state.activeFieldId];
  const existingNorms = state.items.map(i => normalizeTitle(i.title)).filter(Boolean);
  const pool = (def?.suggestions || []).filter(s => {
    const ns = normalizeTitle(s);
    return ns && !existingNorms.some(t => t === ns || (ns.length >= 3 && (t.includes(ns) || ns.includes(t))));
  });
  if (!pool.length) {
    box.hidden = true;
    return;
  }
  const pick = pool[state.suggestionIdx % pool.length];
  box.hidden = false;
  el('enc-suggestion-name').textContent = pick;
  el('enc-suggestion-add').onclick = () => openItemModal(null, pick);
  el('enc-suggestion-next').onclick = () => {
    state.suggestionIdx++;
    renderSuggestion(readOnly);
  };
}

function renderCardsArea(readOnly) {
  const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
  const groupItems = activeGroup ? state.items.filter(it => it.group_id === activeGroup.id) : [];
  const limitReached = isDailyLimitReached();
  el('enc-active-group-name').textContent = activeGroup ? activeGroup.name : 'لا توجد مجموعات';
  el('enc-active-group-count').textContent = activeGroup ? `${groupItems.length} بطاقة` : '';
  const addBtn = el('enc-add-item-btn');
  addBtn.hidden = readOnly || !activeGroup || !groupItems.length;
  addBtn.classList.toggle('is-limit', limitReached);
  addBtn.textContent = limitReached ? '🔒 اكتمل حد اليوم (٢/٢)' : '＋ بطاقة جديدة';

  const grid = el('enc-cards-grid');
  grid.replaceChildren();
  const def = FIELDS[state.activeFieldId] || FIELDS.birds;

  if (!groupItems.length) {
    const empty = document.createElement('div');
    empty.className = 'enc-empty-canvas';
    empty.innerHTML = `
      <div class="enc-empty-head">
        <span class="enc-empty-icon">${def.icon}</span>
        <div>
          <h3>${readOnly ? 'لا توجد بطاقات هنا بعد' : 'مساحة بطاقات المجموعة'}</h3>
          <p>${readOnly ? 'لم يضف صاحب الموسوعة بطاقات في هذه المجموعة.' : 'ستظهر بطاقاتك هنا بشكل منظم. أضف صورة ومعلومات أول عنصر لتبدأ!'}</p>
        </div>
      </div>
      <div class="enc-ghost-slots" aria-hidden="${readOnly ? 'true' : 'false'}">
        ${readOnly || !activeGroup ? '' : '<button type="button" id="enc-empty-add" class="enc-ghost-slot enc-ghost-slot-action"><span>＋</span><strong>أضف بطاقة هنا</strong><small>صورة من الاستديو + معلومات</small></button>'}
        <div class="enc-ghost-slot" aria-hidden="true"><div class="gs-media"></div><div class="gs-line"></div><div class="gs-line short"></div></div>
        <div class="enc-ghost-slot" aria-hidden="true"><div class="gs-media"></div><div class="gs-line"></div><div class="gs-line short"></div></div>
        <div class="enc-ghost-slot" aria-hidden="true"><div class="gs-media"></div><div class="gs-line"></div><div class="gs-line short"></div></div>
      </div>
    `;
    grid.append(empty);
    const emptyBtn = el('enc-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openItemModal(null);
    return;
  }

  groupItems.forEach((item, idx) => {
    let parsed = {};
    try { parsed = JSON.parse(item.fields_json || '{}'); } catch {}
    const firstVal = def.smartFields.map(sf => parsed[sf.key]).find(Boolean) || '';

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'enc-card';
    card.style.animationDelay = `${Math.min(idx * 40, 320)}ms`;

    const media = document.createElement('div');
    media.className = 'enc-card-media';
    if (item.photo_key) {
      const img = document.createElement('img');
      img.src = `/api/encyclopedia/photo/${encodeURIComponent(item.photo_key)}`;
      img.alt = item.title;
      img.loading = 'lazy';
      media.append(img);
    } else {
      const ph = document.createElement('span');
      ph.className = 'enc-card-placeholder';
      ph.textContent = def.icon;
      media.append(ph);
    }
    if (item.notes) {
      const b = document.createElement('span');
      b.className = 'enc-card-badge';
      b.textContent = '📝';
      media.append(b);
    }

    const body = document.createElement('div');
    body.className = 'enc-card-body';
    body.innerHTML = `
      <h4 class="enc-card-title">${escapeHtml(item.title)}</h4>
      ${firstVal ? `<span class="enc-card-sub">${escapeHtml(firstVal)}</span>` : ''}
    `;

    card.append(media, body);
    card.onclick = () => openViewModal(item, readOnly);
    grid.append(card);
  });

  if (!readOnly && activeGroup && !limitReached) {
    const addTile = document.createElement('button');
    addTile.type = 'button';
    addTile.className = 'enc-add-card';
    addTile.innerHTML = '<span>＋</span>إضافة بطاقة جديدة';
    addTile.onclick = () => openItemModal(null);
    grid.append(addTile);
  }
}

function openViewModal(item, readOnly) {
  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  const grp = state.groups.find(g => g.id === item.group_id);
  let parsed = {};
  try { parsed = JSON.parse(item.fields_json || '{}'); } catch {}

  const media = el('enc-view-media');
  media.replaceChildren();
  if (item.photo_key) {
    const img = document.createElement('img');
    img.src = `/api/encyclopedia/photo/${encodeURIComponent(item.photo_key)}`;
    img.alt = item.title;
    img.onclick = () => {
      el('enc-lightbox-img').src = img.src;
      openModal('enc-lightbox');
    };
    media.append(img);
  } else {
    const ph = document.createElement('span');
    ph.className = 'enc-card-placeholder';
    ph.textContent = def.icon;
    media.append(ph);
  }

  el('enc-view-group').textContent = grp ? grp.name : def.name;
  el('enc-view-title').textContent = item.title;

  const dl = el('enc-view-fields');
  dl.replaceChildren();
  def.smartFields.forEach(sf => {
    const val = parsed[sf.key];
    if (!val) return;
    const div = document.createElement('div');
    div.innerHTML = `<dt>${sf.label}</dt><dd>${escapeHtml(val)}</dd>`;
    dl.append(div);
  });
  dl.hidden = dl.children.length === 0;

  const notesEl = el('enc-view-notes');
  notesEl.textContent = item.notes || '';
  notesEl.hidden = !item.notes;

  el('enc-view-date').textContent = item.created_at ? `أُضيفت: ${new Date(item.created_at).toLocaleDateString('ar-SA')}` : '';

  el('enc-view-actions').hidden = readOnly;
  el('enc-view-edit').onclick = () => {
    closeModal('enc-view-modal');
    openItemModal(item);
  };
  el('enc-view-delete').onclick = async () => {
    const ok = await askDialog({ title: `حذف "${item.title}"؟`, confirmText: 'حذف', danger: true });
    if (!ok) return;
    const r = await fetch('/api/encyclopedia/items', {
      method: 'DELETE',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: item.id })
    });
    if (r.ok) {
      closeModal('enc-view-modal');
      toast('تم حذف البطاقة');
      await loadMyEncyclopedia();
    }
  };
  openModal('enc-view-modal');
}

el('enc-add-group-btn').onclick = async () => {
  const name = await askDialog({ title: 'إضافة مجموعة جديدة', inputValue: '', confirmText: 'إنشاء' });
  if (!name) return;
  const r = await fetch('/api/encyclopedia/groups', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ fieldId: state.activeFieldId, name })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) {
    toast(d.error || 'تعذر إنشاء المجموعة.', true);
    return;
  }
  state.activeGroupId = d.id;
  toast('تمت إضافة المجموعة');
  await loadMyEncyclopedia();
};

function openItemModal(existingItem = null, prefillTitle = '') {
  if (!existingItem && isDailyLimitReached()) {
    toast('يمكنك إضافة بطاقتين فقط في اليوم الواحد. عد غداً لإضافة المزيد!', true);
    return;
  }
  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  state.editingItemId = existingItem ? existingItem.id : null;
  state.pendingPhotoBlob = null;
  state.existingPhotoKey = existingItem ? existingItem.photo_key : null;
  state.photoRemoved = false;

  el('enc-item-modal-title').textContent = existingItem ? 'تعديل البطاقة' : 'بطاقة اكتشاف جديدة';
  el('enc-item-title-label').textContent = def.titleLabel;
  el('enc-item-title').value = existingItem ? existingItem.title : prefillTitle;
  el('enc-item-notes').value = existingItem ? (existingItem.notes || '') : '';
  el('enc-item-photo-input').value = '';

  const sel = el('enc-item-group');
  sel.replaceChildren();
  state.groups.filter(g => g.field_id === state.activeFieldId).forEach(g => {
    const opt = document.createElement('option');
    opt.value = g.id;
    opt.textContent = g.name;
    sel.append(opt);
  });
  sel.value = existingItem ? existingItem.group_id : state.activeGroupId;

  const preview = el('enc-item-photo-preview');
  const hint = el('enc-dropzone-hint');
  const rmBtn = el('enc-remove-photo-btn');
  if (existingItem?.photo_key) {
    preview.src = `/api/encyclopedia/photo/${encodeURIComponent(existingItem.photo_key)}`;
    preview.hidden = false;
    hint.hidden = true;
    rmBtn.hidden = false;
  } else {
    preview.hidden = true;
    hint.hidden = false;
    rmBtn.hidden = true;
  }

  let parsed = {};
  if (existingItem) {
    try { parsed = JSON.parse(existingItem.fields_json || '{}'); } catch {}
  }
  const smartWrap = el('enc-item-smart-fields');
  smartWrap.replaceChildren();
  def.smartFields.forEach(sf => {
    const label = document.createElement('label');
    label.className = 'enc-label';
    const span = document.createElement('span');
    span.textContent = sf.label;
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 120;
    input.dataset.smartKey = sf.key;
    input.placeholder = sf.placeholder || '';
    input.value = parsed[sf.key] || '';
    label.append(span, input);
    smartWrap.append(label);
  });

  openModal('enc-item-modal');
  setTimeout(() => el('enc-item-title').focus(), 40);
}

el('enc-add-item-btn').onclick = () => openItemModal(null);
el('enc-fab').onclick = () => openItemModal(null);

el('enc-remove-photo-btn').onclick = () => {
  state.pendingPhotoBlob = null;
  state.existingPhotoKey = null;
  state.photoRemoved = true;
  el('enc-item-photo-preview').hidden = true;
  el('enc-dropzone-hint').hidden = false;
  el('enc-remove-photo-btn').hidden = true;
  el('enc-item-photo-input').value = '';
};

async function handleSelectedFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  try {
    const blob = await compressImage(file);
    state.pendingPhotoBlob = blob;
    state.photoRemoved = false;
    el('enc-item-photo-preview').src = URL.createObjectURL(blob);
    el('enc-item-photo-preview').hidden = false;
    el('enc-dropzone-hint').hidden = true;
    el('enc-remove-photo-btn').hidden = false;
  } catch (err) {
    toast(err.message || 'تعذر تجهيز الصورة', true);
  }
}

el('enc-item-photo-input').onchange = e => handleSelectedFile(e.target.files?.[0]);

const dz = el('enc-dropzone');
dz.ondragover = e => { e.preventDefault(); dz.classList.add('dragging'); };
dz.ondragleave = () => dz.classList.remove('dragging');
dz.ondrop = e => {
  e.preventDefault();
  dz.classList.remove('dragging');
  handleSelectedFile(e.dataTransfer?.files?.[0]);
};

async function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1200;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        blob => (blob ? resolve(blob) : reject(new Error('تعذر ضغط الصورة'))),
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('تعذر قراءة الصورة'));
    };
    img.src = url;
  });
}

el('enc-item-form').onsubmit = async e => {
  e.preventDefault();
  const btn = el('enc-save-item-btn');
  btn.disabled = true;
  btn.textContent = 'جاري الحفظ…';
  try {
    let photoKey = state.photoRemoved ? null : state.existingPhotoKey;
    if (state.pendingPhotoBlob) {
      const up = await fetch('/api/encyclopedia/upload-photo', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'image/jpeg' }),
        body: state.pendingPhotoBlob
      });
      const upData = await up.json().catch(() => ({}));
      if (!up.ok || !upData.ok) {
        toast(upData.error || 'تعذر رفع الصورة', true);
        return;
      }
      photoKey = upData.photoKey;
    }

    const fields = {};
    document.querySelectorAll('#enc-item-smart-fields input[data-smart-key]').forEach(inp => {
      const val = inp.value.trim();
      if (val) fields[inp.dataset.smartKey] = val;
    });

    const chosenGroup = Number(el('enc-item-group').value) || state.activeGroupId;
    const payload = {
      ...(state.editingItemId ? { id: state.editingItemId } : {}),
      fieldId: state.activeFieldId,
      groupId: chosenGroup,
      title: el('enc-item-title').value.trim(),
      ...(photoKey !== undefined ? { photoKey } : {}),
      fields,
      notes: el('enc-item-notes').value.trim()
    };

    const res = await fetch('/api/encyclopedia/items', {
      method: state.editingItemId ? 'PATCH' : 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      if (data.dailyLimitReached) {
        state.dailyUsed = state.dailyLimit;
        closeModal('enc-item-modal');
        renderWorkspace();
      }
      toast(data.error || 'تعذر حفظ البطاقة', true);
      return;
    }
    state.activeGroupId = chosenGroup;
    closeModal('enc-item-modal');
    toast(state.editingItemId ? 'تم تحديث البطاقة' : 'تمت إضافة البطاقة!');
    await loadMyEncyclopedia();
  } finally {
    btn.disabled = false;
    btn.textContent = 'حفظ البطاقة';
  }
};

el('enc-share-btn').onclick = async () => {
  if (!state.profile) return;
  if (state.items.length < 15) {
    toast('تفتح ميزة المشاركة عند الوصول إلى مستوى «باحث» (١٥ بطاقة).');
    return;
  }
  const nextShared = !state.profile.is_shared;
  const res = await fetch('/api/encyclopedia/share', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ isShared: nextShared })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    toast(data.error || 'تعذر تحديث حالة المشاركة.', true);
    return;
  }
  state.profile.is_shared = nextShared ? 1 : 0;
  toast(nextShared ? 'أصبحت موسوعتك متاحة للأعضاء 🌐' : 'أصبحت موسوعتك خاصة 🔒');
  renderWorkspace();
};

el('enc-browse-btn').onclick = async () => {
  const list = el('enc-browse-list');
  list.textContent = 'جاري التحميل…';
  openModal('enc-browse-modal');
  const res = await fetch('/api/encyclopedia/browse', { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    list.textContent = data.error || 'تعذر جلب الموسوعات.';
    return;
  }
  el('enc-browse-modal-title').textContent = data.isAdmin ? 'جميع موسوعات المستخدمين (إدارة)' : 'موسوعات الأعضاء المشتركة';
  list.replaceChildren();
  if (!data.profiles?.length) {
    list.textContent = 'لا توجد موسوعات مشتركة حالياً.';
    return;
  }
  data.profiles.forEach(p => {
    const def = FIELDS[p.field_id] || { icon: '📘', name: p.field_id, color: '#d4ab5a' };
    const lv = levelInfo(Number(p.item_count || 0));
    const row = document.createElement('div');
    row.className = 'enc-browse-row';
    row.innerHTML = `
      <div class="enc-avatar" style="--accent:${def.color}">${def.icon}</div>
      <div class="enc-browse-info">
        <strong>${escapeHtml(p.username)}</strong>
        <span class="enc-muted enc-small">${def.name} · ${lv.icon} ${lv.label} · ${p.item_count} بطاقة ${p.is_shared ? '' : '· 🔒 خاصة'}</span>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enc-chip-btn';
    btn.textContent = 'تصفح';
    btn.onclick = () => openOtherEncyclopedia(p.username);
    row.append(btn);
    list.append(row);
  });
};

async function openOtherEncyclopedia(target) {
  closeModal('enc-browse-modal');
  if (target === currentUser) {
    await loadMyEncyclopedia();
    return;
  }
  const res = await fetch(`/api/encyclopedia/view?target=${encodeURIComponent(target)}`, { headers: authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    toast(data.error || 'تعذر فتح الموسوعة.', true);
    return;
  }
  state.profile = data.profile;
  state.groups = data.groups || [];
  state.items = data.items || [];
  state.level = levelInfo(state.items.length);
  state.readOnlyOwner = data.profile.username;
  state.activeFieldId = data.profile.field_id;
  state.activeGroupId = null;
  renderWorkspace();
}

el('enc-back-to-mine-btn').onclick = () => loadMyEncyclopedia();

el('enc-login-form').onsubmit = async e => {
  e.preventDefault();
  const name = el('enc-login-name').value.trim();
  const pin = el('enc-login-pin').value.trim();
  const errEl = el('enc-login-error');
  errEl.hidden = true;
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: name, pin })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    errEl.textContent = data.error || 'تعذر تسجيل الدخول.';
    errEl.hidden = false;
    return;
  }
  currentUser = data.username;
  currentPin = pin;
  localStorage.setItem('waraq_user', currentUser);
  localStorage.setItem('waraq_user_pin', currentPin);
  localStorage.setItem('waraq_user_role', data.role || 'user');
  localStorage.setItem('waraq_user_approved', data.approved ? '1' : '0');
  await loadMyEncyclopedia();
};

loadMyEncyclopedia();
