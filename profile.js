'use strict';

const FIELDS = {
  birds: {
    icon: '🦅',
    name: 'الطيور',
    desc: 'توثيق أنواع الطيور، مواطنها الطبيعية، غذائها، وخصائصها المميزة.',
    starterGroups: ['طيور جارحة', 'طيور مغردة', 'طيور مائية'],
    titleLabel: 'اسم الطائر *',
    smartFields: [
      { key: 'habitat', label: 'الموطن / البيئة', placeholder: 'مثال: الجبال، السواحل…' },
      { key: 'diet', label: 'الغذاء', placeholder: 'مثال: الحبوب، الأسماك…' },
      { key: 'feature', label: 'صفة مميزة', placeholder: 'مثال: الهجرة الموسمية…' }
    ]
  },
  minerals: {
    icon: '💎',
    name: 'المعادن والأحجار',
    desc: 'استكشاف الأحجار الكريمة والمعادن الطبيعية وأماكن تواجدها واستخداماتها.',
    starterGroups: ['أحجار كريمة', 'معادن طبيعية', 'صخور نادرة'],
    titleLabel: 'اسم المعدن أو الحجر *',
    smartFields: [
      { key: 'color', label: 'اللون / البريق', placeholder: 'مثال: أزرق شفاف…' },
      { key: 'origin', label: 'أماكن التواجد', placeholder: 'مثال: البراكين، الجبال…' },
      { key: 'usage', label: 'الاستخدام', placeholder: 'مثال: الحلي، الصناعة…' }
    ]
  },
  plants: {
    icon: '🌺',
    name: 'النباتات والزهور',
    desc: 'جمع معلومات عن الزهور والنباتات، مواسمها، فوائدها، وطرق العناية بها.',
    starterGroups: ['زهور برية', 'نباتات عطرية', 'أشجار وشجيرات'],
    titleLabel: 'اسم النبات أو الزهرة *',
    smartFields: [
      { key: 'season', label: 'الموسم / المناخ', placeholder: 'مثال: الربيع، صحراوي…' },
      { key: 'benefit', label: 'الفائدة', placeholder: 'مثال: عطرية، طبية…' },
      { key: 'care', label: 'طريقة العناية', placeholder: 'مثال: شمس مباشرة وري معتدل…' }
    ]
  },
  coins: {
    icon: '🪙',
    name: 'العملات',
    desc: 'أرشفة العملات التاريخية والورقية والتذكارية، دولها، وعصورها.',
    starterGroups: ['عملات إسلامية وتاريخية', 'عملات ورقية', 'عملات تذكارية'],
    titleLabel: 'اسم العملة أو الفئة *',
    smartFields: [
      { key: 'country', label: 'الدولة / العهد', placeholder: 'مثال: الدولة الأموية، السعودية…' },
      { key: 'year', label: 'السنة / التاريخ', placeholder: 'مثال: ١٣٧٩هـ…' },
      { key: 'material', label: 'المعدن / الخامة', placeholder: 'مثال: فضة، ذهب، ورق…' }
    ]
  },
  inventions: {
    icon: '💡',
    name: 'الاختراعات',
    desc: 'توثيق الاختراعات والاكتشافات العلمية، مخترعيها، وأثرها في حياتنا.',
    starterGroups: ['اختراعات علمية', 'تقنيات حديثة', 'ابتكارات طبية وهندسية'],
    titleLabel: 'اسم الاختراع *',
    smartFields: [
      { key: 'inventor', label: 'المخترع', placeholder: 'مثال: ابن الهيثم…' },
      { key: 'year', label: 'سنة الاختراع', placeholder: 'مثال: ١٩٠٣م…' },
      { key: 'impact', label: 'الأهمية والأثر', placeholder: 'مثال: أحدث نقلة في الاتصالات…' }
    ]
  },
  marine: {
    icon: '🐋',
    name: 'الكائنات البحرية',
    desc: 'التعرف على الكائنات البحرية من أسماك وشعاب مرجانية وثدييات بحرية.',
    starterGroups: ['أسماك', 'شعاب مرجانية ورخويات', 'ثدييات بحرية'],
    titleLabel: 'اسم الكائن البحري *',
    smartFields: [
      { key: 'habitat', label: 'الموطن / العمق', placeholder: 'مثال: البحر الأحمر، المياه العميقة…' },
      { key: 'diet', label: 'الغذاء', placeholder: 'مثال: العوالق، الأسماك الصغيرة…' },
      { key: 'feature', label: 'معلومة مميزة', placeholder: 'مثال: يتوهج في الظلام…' }
    ]
  },
  landmarks: {
    icon: '🏛️',
    name: 'المعالم التاريخية',
    desc: 'توثيق القلاع والمساجد والآثار والمعالم الحضارية عبر التاريخ.',
    starterGroups: ['قلاع وحصون', 'مساجد وآثار إسلامية', 'معالم حضارية قديمة'],
    titleLabel: 'اسم المعلم *',
    smartFields: [
      { key: 'location', label: 'المدينة / الدولة', placeholder: 'مثال: العلا، السعودية…' },
      { key: 'era', label: 'الحقبة / التاريخ', placeholder: 'مثال: القرن الأول الهجري…' },
      { key: 'fame', label: 'سبب الشهرة', placeholder: 'مثال: العمارة النبطية…' }
    ]
  },
  aircraft: {
    icon: '✈️',
    name: 'الطائرات',
    desc: 'جمع بطاقات الطائرات المدنية والتاريخية والمروحية ومواصفاتها.',
    starterGroups: ['طائرات مدنية', 'طائرات تاريخية', 'طائرات مروحية وشراعية'],
    titleLabel: 'طراز الطائرة *',
    smartFields: [
      { key: 'maker', label: 'الشركة / الدولة', placeholder: 'مثال: بوينغ، إيرباص…' },
      { key: 'year', label: 'سنة الظهور', placeholder: 'مثال: ١٩٦٩م…' },
      { key: 'category', label: 'التصنيف', placeholder: 'مثال: نفاثة طويلة المدى…' }
    ]
  }
};

const el = id => document.getElementById(id);

let currentUser = localStorage.getItem('waraq_user') || '';
let currentPin = localStorage.getItem('waraq_user_pin') || '';
let adminPin = sessionStorage.getItem('waraq_admin_pin') || '';

let state = {
  profile: null,
  groups: [],
  items: [],
  level: { id: 'beginner', label: 'مبتدئ', rank: 1 },
  isAdmin: false,
  activeFieldId: null,
  activeGroupId: null,
  readOnlyOwner: null,
  pendingFieldId: null,
  pendingIsSecondary: false,
  editingItemId: null,
  pendingPhotoBlob: null,
  existingPhotoKey: null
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

function showSection(id) {
  for (const s of ['enc-login-view', 'enc-status-view', 'enc-onboarding-view', 'enc-workspace']) {
    el(s).hidden = s !== id;
  }
}

function openModal(id) {
  el(id).hidden = false;
}

function closeModal(id) {
  el(id).hidden = true;
}

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.onclick = () => closeModal(btn.getAttribute('data-close'));
});

document.querySelectorAll('.enc-modal-backdrop').forEach(backdrop => {
  backdrop.onclick = e => {
    if (e.target === backdrop) backdrop.hidden = true;
  };
});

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
    state.level = data.level || { id: 'beginner', label: 'مبتدئ', rank: 1 };
    state.isAdmin = Boolean(data.isAdmin);
    state.readOnlyOwner = null;

    renderTopMeta();
    if (!state.profile) {
      renderOnboarding(false);
    } else {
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

function renderTopMeta() {
  el('enc-user-meta').hidden = false;
  el('enc-username-badge').textContent = state.readOnlyOwner ? `${state.readOnlyOwner} (عرض)` : currentUser;
  el('enc-level-badge').textContent = `المستوى: ${state.level.label}`;
  el('enc-count-badge').textContent = `${state.items.length} بطاقة`;

  const shareBtn = el('enc-share-btn');
  if (state.profile && !state.readOnlyOwner) {
    shareBtn.hidden = false;
    if (state.items.length < 15) {
      shareBtn.className = 'enc-top-btn';
      shareBtn.textContent = '🔒 المشاركة (تفتح عند مستوى باحث)';
      shareBtn.title = 'اجمع ١٥ بطاقة للوصول إلى مستوى باحث وفتح المشاركة';
    } else if (state.profile.is_shared) {
      shareBtn.className = 'enc-top-btn is-shared';
      shareBtn.textContent = '🌐 مشاركة الموسوعة: مفعّلة';
    } else {
      shareBtn.className = 'enc-top-btn';
      shareBtn.textContent = '🔒 موسوعتي خاصة (اضغط للمشاركة)';
    }
  } else {
    shareBtn.hidden = true;
  }
}

function renderOnboarding(isSecondary) {
  showSection('enc-onboarding-view');
  const grid = el('enc-fields-grid');
  grid.replaceChildren();
  Object.entries(FIELDS).forEach(([fieldId, def]) => {
    if (isSecondary && state.profile && (fieldId === state.profile.field_id || fieldId === state.profile.secondary_field_id)) {
      return;
    }
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'enc-field-card';
    card.innerHTML = `
      <div class="enc-field-card-top">
        <span class="enc-field-card-icon">${def.icon}</span>
        <span>${def.name}</span>
      </div>
      <p>${def.desc}</p>
    `;
    card.onclick = () => openFieldConfirmModal(fieldId, isSecondary);
    grid.append(card);
  });
}

function openFieldConfirmModal(fieldId, isSecondary) {
  const def = FIELDS[fieldId];
  state.pendingFieldId = fieldId;
  state.pendingIsSecondary = isSecondary;
  el('enc-field-modal-title').textContent = `${def.icon} ${def.name}`;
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
    ? 'مكافأة وصولك لمستوى خبير: يمكنك إضافة هذا المجال الثاني لموسوعتك الآن.'
    : 'تنبيه: اختيار المجال نهائي ولا يمكن تغييره أو فتح مجال آخر إلا بعد وصولك إلى مستوى «خبير» (٣٠ بطاقة).';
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
    alert(data.error || 'تعذر حفظ المجال.');
    return;
  }
  closeModal('enc-field-modal');
  state.activeFieldId = state.pendingFieldId;
  await loadMyEncyclopedia();
};

function renderWorkspace() {
  showSection('enc-workspace');
  const readOnly = Boolean(state.readOnlyOwner);
  el('enc-readonly-banner').hidden = !readOnly;
  if (readOnly) {
    el('enc-readonly-label').textContent = `أنت تتصفح موسوعة: ${state.readOnlyOwner} (للقراءة فقط)`;
  }

  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  el('enc-active-field-icon').textContent = def.icon;
  el('enc-active-field-name').textContent = def.name;

  // Field switcher if secondary field exists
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

  renderDiscoveryBadges();
  renderGroupsSidebar(readOnly);
  renderCardsArea(readOnly);
}

function renderDiscoveryBadges() {
  const bar = el('enc-badges-bar');
  bar.replaceChildren();
  const total = state.items.length;
  const groupCount = state.groups.length;
  const badges = [];
  if (total >= 1) badges.push('🌱 أول بطاقة');
  if (groupCount >= 3) badges.push('🗂️ منظّم المجموعات');
  if (total >= 5) badges.push('🧭 مستكشف');
  if (total >= 15) badges.push('🔬 باحث');
  if (total >= 30) badges.push('🏆 خبير الموسوعة');
  if (!badges.length) badges.push('✨ ابدأ بإضافة أول بطاقة');
  badges.forEach(b => {
    const chip = document.createElement('span');
    chip.className = 'enc-badge-chip';
    chip.textContent = b;
    bar.append(chip);
  });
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
    btn.innerHTML = `<span>${escapeHtml(g.name)}</span><span class="enc-group-count">${count}</span>`;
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
      renameBtn.title = 'تعديل اسم المجموعة';
      renameBtn.textContent = '✏️';
      renameBtn.onclick = async () => {
        const nextName = prompt('اسم المجموعة الجديد:', g.name);
        if (!nextName || !nextName.trim()) return;
        const r = await fetch('/api/encyclopedia/groups', {
          method: 'PATCH',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ id: g.id, name: nextName.trim() })
        });
        if (r.ok) await loadMyEncyclopedia();
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'enc-icon-btn';
      delBtn.title = 'حذف المجموعة';
      delBtn.textContent = '🗑️';
      delBtn.onclick = async () => {
        if (!confirm(`حذف مجموعة "${g.name}" وجميع بطاقاتها؟`)) return;
        const r = await fetch('/api/encyclopedia/groups', {
          method: 'DELETE',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ id: g.id })
        });
        if (r.ok) {
          if (state.activeGroupId === g.id) state.activeGroupId = null;
          await loadMyEncyclopedia();
        }
      };
      row.append(renameBtn, delBtn);
    }
    list.append(row);
  });
}

function renderCardsArea(readOnly) {
  const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
  const groupItems = activeGroup ? state.items.filter(it => it.group_id === activeGroup.id) : [];
  el('enc-active-group-name').textContent = activeGroup ? activeGroup.name : 'لا توجد مجموعات';
  el('enc-active-group-count').textContent = activeGroup ? `${groupItems.length} بطاقة موثقة` : '';
  el('enc-add-item-btn').hidden = readOnly || !activeGroup;

  const grid = el('enc-cards-grid');
  grid.replaceChildren();
  if (!groupItems.length) {
    const empty = document.createElement('div');
    empty.className = 'enc-empty-state';
    empty.textContent = readOnly ? 'لا توجد بطاقات في هذه المجموعة بعد.' : 'هذه المجموعة فارغة — أضف أول بطاقة من الاستديو لتبدأ الاكتشاف!';
    grid.append(empty);
    return;
  }

  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  groupItems.forEach(item => {
    let parsedFields = {};
    try {
      parsedFields = JSON.parse(item.fields_json || '{}');
    } catch {}

    const card = document.createElement('article');
    card.className = 'enc-card';

    const imgWrap = document.createElement('div');
    imgWrap.className = 'enc-card-img-wrap';
    if (item.photo_key) {
      const img = document.createElement('img');
      img.src = `/api/encyclopedia/photo/${encodeURIComponent(item.photo_key)}`;
      img.alt = item.title;
      img.loading = 'lazy';
      imgWrap.append(img);
      imgWrap.onclick = () => {
        el('enc-lightbox-img').src = img.src;
        el('enc-lightbox-caption').textContent = item.title;
        openModal('enc-lightbox');
      };
    } else {
      const placeholder = document.createElement('span');
      placeholder.className = 'enc-card-no-img';
      placeholder.textContent = def.icon;
      imgWrap.append(placeholder);
    }

    const body = document.createElement('div');
    body.className = 'enc-card-body';

    const title = document.createElement('h4');
    title.className = 'enc-card-title';
    title.textContent = item.title;
    body.append(title);

    const meta = document.createElement('div');
    meta.className = 'enc-card-meta';
    def.smartFields.forEach(sf => {
      const val = parsedFields[sf.key];
      if (!val) return;
      const row = document.createElement('div');
      row.className = 'enc-card-meta-row';
      row.innerHTML = `<span class="enc-card-meta-label">${sf.label}:</span><span>${escapeHtml(val)}</span>`;
      meta.append(row);
    });
    if (meta.children.length) body.append(meta);

    if (item.notes) {
      const notes = document.createElement('p');
      notes.className = 'enc-card-notes';
      notes.textContent = item.notes;
      body.append(notes);
    }

    if (!readOnly) {
      const actions = document.createElement('div');
      actions.className = 'enc-card-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.textContent = '✏️ تعديل';
      editBtn.onclick = () => openItemModal(item);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'danger';
      delBtn.textContent = '🗑️ حذف';
      delBtn.onclick = async () => {
        if (!confirm(`هل تريد حذف بطاقة "${item.title}"؟`)) return;
        const r = await fetch('/api/encyclopedia/items', {
          method: 'DELETE',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ id: item.id })
        });
        if (r.ok) await loadMyEncyclopedia();
      };

      actions.append(editBtn, delBtn);
      body.append(actions);
    }

    card.append(imgWrap, body);
    grid.append(card);
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

el('enc-add-group-btn').onclick = async () => {
  const name = prompt('اسم المجموعة الجديدة:');
  if (!name || !name.trim()) return;
  const r = await fetch('/api/encyclopedia/groups', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ fieldId: state.activeFieldId, name: name.trim() })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) {
    alert(d.error || 'تعذر إنشاء المجموعة.');
    return;
  }
  state.activeGroupId = d.id;
  await loadMyEncyclopedia();
};

function openItemModal(existingItem = null) {
  const def = FIELDS[state.activeFieldId] || FIELDS.birds;
  state.editingItemId = existingItem ? existingItem.id : null;
  state.pendingPhotoBlob = null;
  state.existingPhotoKey = existingItem ? existingItem.photo_key : null;

  el('enc-item-modal-title').textContent = existingItem ? 'تعديل البطاقة' : 'إضافة بطاقة جديدة';
  el('enc-item-title-label').textContent = def.titleLabel;
  el('enc-item-title').value = existingItem ? existingItem.title : '';
  el('enc-item-notes').value = existingItem ? (existingItem.notes || '') : '';
  el('enc-item-photo-input').value = '';

  const previewWrap = el('enc-item-photo-preview-wrap');
  if (existingItem?.photo_key) {
    el('enc-item-photo-preview').src = `/api/encyclopedia/photo/${encodeURIComponent(existingItem.photo_key)}`;
    previewWrap.hidden = false;
  } else {
    previewWrap.hidden = true;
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
}

el('enc-add-item-btn').onclick = () => openItemModal(null);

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
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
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

el('enc-item-photo-input').onchange = async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const blob = await compressImage(file);
    state.pendingPhotoBlob = blob;
    el('enc-item-photo-preview').src = URL.createObjectURL(blob);
    el('enc-item-photo-preview-wrap').hidden = false;
  } catch (err) {
    alert(err.message || 'تعذر تجهيز الصورة');
  }
};

el('enc-item-form').onsubmit = async e => {
  e.preventDefault();
  const btn = el('enc-save-item-btn');
  btn.disabled = true;
  btn.textContent = 'جاري الحفظ…';
  try {
    let photoKey = state.existingPhotoKey;
    if (state.pendingPhotoBlob) {
      const up = await fetch('/api/encyclopedia/upload-photo', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'image/jpeg' }),
        body: state.pendingPhotoBlob
      });
      const upData = await up.json().catch(() => ({}));
      if (!up.ok || !upData.ok) {
        alert(upData.error || 'تعذر رفع الصورة');
        return;
      }
      photoKey = upData.photoKey;
    }

    const fields = {};
    document.querySelectorAll('#enc-item-smart-fields input[data-smart-key]').forEach(inp => {
      const val = inp.value.trim();
      if (val) fields[inp.dataset.smartKey] = val;
    });

    const payload = {
      ...(state.editingItemId ? { id: state.editingItemId } : {}),
      fieldId: state.activeFieldId,
      groupId: state.activeGroupId,
      title: el('enc-item-title').value.trim(),
      photoKey,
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
      alert(data.error || 'تعذر حفظ البطاقة');
      return;
    }
    closeModal('enc-item-modal');
    await loadMyEncyclopedia();
  } finally {
    btn.disabled = false;
    btn.textContent = 'حفظ البطاقة';
  }
};

el('enc-share-btn').onclick = async () => {
  if (!state.profile) return;
  if (state.items.length < 15) {
    alert('تفتح ميزة المشاركة عند الوصول إلى مستوى «باحث» (١٥ بطاقة).');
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
    alert(data.error || 'تعذر تحديث حالة المشاركة.');
    return;
  }
  state.profile.is_shared = nextShared ? 1 : 0;
  renderTopMeta();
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
    const def = FIELDS[p.field_id] || { icon: '📘', name: p.field_id };
    const row = document.createElement('div');
    row.className = 'enc-browse-row';
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(p.username)}</strong>
        <div class="enc-muted">${def.icon} ${def.name} · ${p.level.label} · ${p.item_count} بطاقة ${p.is_shared ? '' : '· 🔒 خاصة'}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enc-small-btn';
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
    alert(data.error || 'تعذر فتح الموسوعة.');
    return;
  }
  state.profile = data.profile;
  state.groups = data.groups || [];
  state.items = data.items || [];
  state.level = data.level;
  state.readOnlyOwner = data.profile.username;
  state.activeFieldId = data.profile.field_id;
  state.activeGroupId = null;
  renderTopMeta();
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
