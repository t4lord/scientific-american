(() => {
  const esc = s => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const isImgUrl = url =>
    /\.(png|jpe?g|webp|gif|svg)(\?[^\s]*)?$/i.test(url) ||
    /\/api\/encyclopedia\/photo\/|Special:FilePath|oaiusercontent\.com|images\.openai\.com|images\.unsplash\.com|purpose=inline/i.test(url);

  const isFaviconUrl = url => /google\.com\/s2\/favicons/i.test(url);

  function renderImgHtml(url, alt) {
    const label = (alt && alt.toLowerCase() !== 'image') ? `<figcaption>${esc(alt)}</figcaption>` : '';
    return `<figure class="rich-fig" data-img-url="${esc(url)}"><a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="${esc(alt)}" loading="lazy"></a>${label}</figure>`;
  }

  function inlineMd(str) {
    let raw = String(str || '').replace(/&#x20;/gi, ' ').replace(/&nbsp;/gi, ' ');
    // Preserve raw <img src="..."> tags by converting to markdown image syntax before escaping
    raw = raw.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, (_, src) => `![](${src})`);
    let out = esc(raw);
    out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, url) =>
      isFaviconUrl(url) ? '' : renderImgHtml(url, alt)
    );
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g, (_, txt, url) => {
      if (isFaviconUrl(url)) return '';
      return isImgUrl(url)
        ? renderImgHtml(url, txt)
        : `<a href="${esc(url)}" target="_blank" rel="noopener">${txt}</a>`;
    });
    out = out.replace(/(^|[\s>])(https?:\/\/[^\s<]+|\/api\/encyclopedia\/photo\/[^\s<]+)/g, (m, pre, url) => {
      if (isFaviconUrl(url) || !isImgUrl(url)) return m;
      return `${pre}${renderImgHtml(url, '')}`;
    });
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    return out;
  }

  function renderMdBlock(text) {
    const lines = text.split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) { i++; continue; }

      if (/^---+$/.test(trimmed)) { out.push('<hr>'); i++; continue; }

      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        out.push(`<h${lvl}>${inlineMd(hMatch[2])}</h${lvl}>`);
        i++;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const q = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          q.push(inlineMd(lines[i].trim().replace(/^>\s?/, '')));
          i++;
        }
        out.push(`<blockquote>${q.join('<br>')}</blockquote>`);
        continue;
      }

      if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        const parseRow = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
        const headers = parseRow(lines[i]);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        out.push('<table><thead><tr>' + headers.map(h => `<th>${inlineMd(h)}</th>`).join('') + '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + r.map(c => `<td>${inlineMd(c)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table>');
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(`<li>${inlineMd(lines[i].trim().replace(/^[-*•]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(`<li>${inlineMd(lines[i].trim().replace(/^\d+[.)]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      const para = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s+|[-*•]\s+|\d+[.)]\s+|>|---+)/.test(lines[i].trim()) &&
        !(lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]))
      ) {
        para.push(inlineMd(lines[i]));
        i++;
      }
      out.push(`<p>${para.join('<br>')}</p>`);
    }
    return out.join('');
  }

  let mermaidPromise = null;
  function runMermaid(container) {
    if (!container.querySelector('.mermaid')) return;
    if (!mermaidPromise) {
      mermaidPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
        s.onload = () => {
          window.mermaid?.initialize({ startOnLoad: false, theme: 'neutral' });
          resolve();
        };
        s.onerror = reject;
        document.head.append(s);
      });
    }
    mermaidPromise.then(() => {
      window.mermaid?.run({ nodes: container.querySelectorAll('.mermaid') }).catch(() => {});
    }).catch(() => {});
  }

  function bellamyDiagram(t) {
    let body = '';
    if (t === 'bellamy') {
      const waves = Array.from({ length: 7 }, (_, i) => `<path d="M15 ${105 + i * 15} Q55 ${85 + i * 15} 95 ${105 + i * 15} T175 ${105 + i * 15} T255 ${105 + i * 15} T325 ${105 + i * 15}" fill="none" stroke="#795438" stroke-width="5"/>`).join('');
      const drops = Array.from({ length: 9 }, (_, i) => `<path d="M${30 + i * 34} 20 q-15 30 0 30 q15 0 0 -30" fill="#60a5fa"/>`).join('');
      body = `<label>الجلد المعالج <input type="checkbox" checked onchange="this.closest('.ency-card').querySelector('.coat').style.opacity=this.checked?1:0;this.closest('.ency-card').querySelector('.penetrate').style.opacity=this.checked?0:1"></label> ` +
        `<label>شدة الماء <input type="range" min="10" max="100" value="55" oninput="this.closest('.ency-card').querySelector('.rain').style.opacity=this.value/100"></label>` +
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 220" width="340" height="220"><rect x="12" y="90" width="316" height="120" fill="#b58b62"></rect>${waves}<g class="rain" opacity=".55">${drops}</g><rect class="coat" x="12" y="82" width="316" height="12" fill="#c18b37"></rect><g class="penetrate" opacity="0"><path d="M60 85 V180 M150 85 V180 M240 85 V180" stroke="#60a5fa" stroke-width="6" stroke-dasharray="5 5"></path></g></svg>`;
    } else if (t === 'bellamypie') {
      body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" width="320" height="190"><circle cx="160" cy="90" r="65" stroke="#c9a14d" stroke-width="35" fill="none"></circle><circle cx="160" cy="90" r="65" stroke="#96704b" stroke-width="35" fill="none" stroke-dasharray="102.1 306.3"></circle><circle cx="160" cy="90" r="65" stroke="#7898ad" stroke-width="35" fill="none" stroke-dasharray="102.1 306.3" stroke-dashoffset="-102.1"></circle><text x="160" y="95" text-anchor="middle">4 غالونات</text></svg><p>الكتان 50% — الجوز 25% — الخشخاش 25%</p>`;
    } else {
      const labels = t === 'bellamyoxid'
        ? ['زيت سائل', 'تفاعل مع الأكسجين', 'غشاء متماسك']
        : t === 'bellamychain'
          ? ['الزراعة وتربية الحيوانات', 'المدابغ ومعاصر الزيوت', 'معالجة الجلود ضد الماء', 'المنتجات النهائية']
          : ['الماء الخارجي', 'الطبقة الخارجية', 'الغشاء الواقي', 'انتقال بخار الرطوبة'];
      const vh = labels.length * 65;
      body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 ${vh}" width="340" height="${vh}">${labels.map((l, i) => `<rect x="45" y="${i * 65 + 5}" width="250" height="45" rx="7" fill="#a88a60" fill-opacity=".25"></rect><text x="170" y="${i * 65 + 32}" text-anchor="middle">${esc(l)}</text>${i < labels.length - 1 ? `<path d="M170 ${i * 65 + 50} v15" stroke="currentColor"></path>` : ''}`).join('')}</svg>`;
    }
    return `<div class="ency-card ency-fig">${body}<small>مخطط توضيحي حديث، وليس وثيقة تاريخية أصلية.</small></div>`;
  }

  function encyDiagram(type) {
    if (type === 'dundonald') {
      return `<figure class="ency-fig"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 270" width="340" height="270" tabindex="0"><path d="M20 220 V100 Q20 45 90 45 Q160 45 160 100 V220 Z" fill="#a88768" stroke="#927252" stroke-width="3"></path><rect x="35" y="113" width="110" height="95" rx="5" fill="#454545"></rect><path d="M90 45 V15 H210 V76" stroke="#d3a44d" stroke-width="7" fill="none"></path><rect x="183" y="76" width="55" height="108" rx="8" fill="#6499bd"></rect><path d="M210 76 V184 H285 V120" stroke="#888" stroke-width="5" fill="none"></path><rect x="260" y="120" width="55" height="64" rx="7" fill="#6499bd"></rect><rect x="187" y="202" width="46" height="45" rx="5" fill="#72543a"></rect><rect x="265" y="202" width="40" height="45" rx="5" fill="#c3a66c"></rect><path d="M210 184 V202 M285 184 V202" stroke="#888" stroke-width="5"></path><g fill="currentColor" text-anchor="middle" font-size="12"><text x="90" y="32">فرن الفحم</text><text x="90" y="240">فحم الكوك</text><text x="210" y="68">المكثف الأول</text><text x="287" y="110">المكثف الثاني</text><text x="210" y="263">القطران</text><text x="285" y="263">نواتج أخرى</text></g></svg><figcaption>مخطط مفاهيمي حديث — اضغط للتكبير</figcaption></figure>`;
    }
    if (type.startsWith('bellamy')) return bellamyDiagram(type);
    const node = (x, y, w, h, lines) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"></rect>` +
      lines.split('|').map((t, i, arr) => `<text x="${x + w / 2}" y="${y + h / 2 + (i - (arr.length - 1) / 2) * 19 + 5}" text-anchor="middle" font-size="13">${esc(t)}</text>`).join('');
    const path = d => `<path d="${d}" fill="none" stroke-width="2"></path>`;
    let s = '';
    let h = 400;
    let caption = 'مخطط توضيحي حديث، وليس وثيقة تاريخية أصلية.';
    if (type === 'hat') {
      h = 500;
      s = node(95, 10, 210, 48, 'جلود الجداء') +
        path('M200 58 V75 H100 V90 M200 75 H300 V90') +
        node(8, 90, 184, 65, 'نزع الشعر بالجير|الغسل أو الطرق لإزالة الجير') +
        node(208, 90, 184, 65, 'النزع بالطريقة الحرارية|دون جير أو غسل') +
        path('M100 155 V170 H300 V155 M200 170 V190') +
        node(95, 190, 210, 55, 'تجفيف الشعر|في الهواء أو المجفف') +
        path('M200 245 V260 H100 V280 M200 260 H300 V280') +
        node(8, 280, 184, 45, 'خلطه بصوف الأغنام') +
        node(208, 280, 184, 45, 'استخدامه منفردًا') +
        path('M100 325 V340 H300 V325 M200 340 V355') +
        node(95, 355, 210, 50, 'صناعة اللباد|بالطريقة التقليدية') +
        path('M200 405 V425') +
        '<ellipse cx="200" cy="473" rx="65" ry="13" fill="#554638"/><path d="M160 472 L168 430 Q200 420 232 430 L240 472 Q200 485 160 472" fill="#75604b"/><text x="200" y="498" text-anchor="middle" font-size="12">القبعة النهائية</text>';
      caption = 'مخطط هندسي معاد إنشاؤه استنادًا إلى وصف البراءة، وليس رسمًا تاريخيًا أصليًا.';
    } else if (type === 'supply') {
      h = 300;
      ['مربو الحيوانات', 'الدباغون ومعالجو الجلود', 'صناع اللباد والقبعات', 'التجار والمستهلكون'].forEach((t, i) => {
        s += node(60, 8 + i * 75, 280, 48, t);
        if (i < 3) s += path(`M200 ${56 + i * 75} V${83 + i * 75}`);
      });
    } else if (type === 'link') {
      h = 170;
      s = node(95, 8, 210, 45, 'جلود الحيوانات الخام') +
        path('M200 53 V75 H100 V90 M200 75 H300 V90') +
        node(5, 90, 190, 70, 'الجلد|اختراع أشتون 002|الدباغة المعدنية') +
        node(205, 90, 190, 70, 'الشعر المنزوع|اختراع تيلستون 001|صناعة القبعات');
    } else if (type === 'collagen') {
      h = 245;
      for (let c = 0; c < 2; c++) {
        const x = c * 200;
        s += node(x + 4, 5, 192, 230, '');
        s += `<text x="${x + 100}" y="28" text-anchor="middle" font-size="14">${c ? 'الدباغة المعدنية' : 'الدباغة النباتية'}</text>`;
        for (let j = 0; j < 3; j++) {
          const a = x + 45 + j * 55;
          s += `<path d="M${a} 45 C${a - 20} 70 ${a + 20} 90 ${a} 110 S${a + 20} 150 ${a} 175" style="stroke:#bc946b" stroke-width="7" fill="none"/>`;
        }
        for (const y of [68, 115, 155]) {
          for (const a of [x + 72, x + 127]) {
            s += `<circle cx="${a}" cy="${y}" r="8" fill="${c ? '#7897bd' : '#779650'}"/>`;
          }
        }
        s += `<text x="${x + 100}" y="198" text-anchor="middle" font-size="11">${c ? 'ارتباط مركبات الحديد بالألياف' : 'ارتباط التانينات بالألياف'}</text><text x="${x + 100}" y="218" text-anchor="middle" font-size="11">تثبيت بنية الكولاجين</text>`;
      }
      caption = 'رسم مفاهيمي حديث لتوضيح مبدأ الدباغة، وليس تمثيلًا دقيقًا للروابط الجزيئية أو رسمًا من البراءة الأصلية.';
    } else if (type === 'chart') {
      return '<div class="ency-card"><h3>مقارنة مدة دباغة الجلود الثقيلة</h3><p>الدباغة النباتية التقليدية — 12 شهرًا</p><div class="ency-bar"><span style="width:100%"></span></div><p>طريقة أشتون — <output id="encyWeeksOut">6</output> أسابيع</p><div class="ency-bar blue"><span id="encyShortBar" style="width:11.5%"></span></div><label>مدة أشتون المفترضة: <input id="encyWeeks" type="range" min="5" max="7" value="6"></label><h2 id="encySaving">88.5%</h2><small>انخفاض نظري في مدة الإنتاج عند مقارنة سنة كاملة بستة أسابيع. يمكن تغيير الافتراض بين خمسة وسبعة أسابيع.</small></div>';
    }
    return `<figure class="ency-fig"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 ${h}" width="400" height="${h}" role="img" aria-label="${esc(type)}" tabindex="0">${s}</svg><figcaption>${esc(caption)} — اضغط للتكبير</figcaption></figure>`;
  }

  function renderEncyLines(t, imgMap = {}) {
    const fmt = s => esc(s).replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    return String(t || '').split('\n').map(l => {
      if (l.startsWith('@صور:')) {
        return '<div class="ency-gallery">' + l.slice(5).split('|').map(rawQ => {
          const q = rawQ.trim();
          const hit = imgMap && imgMap[q];
          const searchUrl = `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(q)}&title=Special:MediaSearch&type=image`;
          if (hit && hit.img) {
            return `<figure class="ency-img-card"><a href="${esc(hit.page || searchUrl)}" target="_blank" rel="noopener"><img src="${esc(hit.img)}" alt="${esc(q)}" loading="lazy" referrerpolicy="no-referrer"></a><figcaption>${esc(q)}</figcaption></figure>`;
          }
          return `<a class="ency-ref" target="_blank" rel="noopener" href="${esc(searchUrl)}">▧ ${esc(q)}<small>بحث في ويكيميديا كومنز — يحتاج الإنترنت</small></a>`;
        }).join('') + '</div>';
      }
      if (l.startsWith('@جدول:')) {
        return '<table>' + l.slice(6).split(';').map((r, i) =>
          '<tr>' + r.split('|').map(c => `<${i ? 'td' : 'th'}>${fmt(c)}</${i ? 'td' : 'th'}>`).join('') + '</tr>'
        ).join('') + '</table>';
      }
      if (l.startsWith('@زمن:')) {
        return '<div class="ency-timeline">' + l.slice(5).split(';').map(r => {
          const idx = r.indexOf('|');
          const a = idx >= 0 ? r.slice(0, idx) : r;
          const b = idx >= 0 ? r.slice(idx + 1) : '';
          return `<details open><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`;
        }).join('') + '</div>';
      }
      if (l.startsWith('@مصدر:')) {
        const [a, b, c] = l.slice(6).split('|');
        return `<p><a href="${esc(b)}" target="_blank" rel="noopener">${esc(a)}</a> — ${esc(c || '')}</p>`;
      }
      if (l.startsWith('@رسم:')) return encyDiagram(l.slice(5).trim());
      if (l.startsWith('# ')) return '<h3>' + fmt(l.slice(2)) + '</h3>';
      return '<p>' + fmt(l) + '</p>';
    }).join('');
  }

  function renderEncyPayload(container, data) {
    const idx = Number(data.index || 0);
    const wrap = document.createElement('div');
    wrap.className = 'ency-wrap';
    let html = `<div class="ency-card ency-notice">أرشيف الدراسة التاريخية (<span dir="ltr">Repertory of Arts and Manufactures — 1794</span>). روابط الصور هي مراجع بحث عن الموضوعات البصرية الواردة في الردود، وليست نسخًا من الصور الأصلية. المخططات المضمنة رسوم حديثة توضيحية.</div>`;
    html += `<div class="ency-toolbar"><input type="search" class="ency-search" placeholder="بحث داخل الموسوعة" aria-label="بحث داخل الموسوعة"><button type="button" class="ency-fold">طي / توسيع</button></div>`;
    const imgMap = data.imgMap || {};
    html += `<h2 class="ency-title">${esc(data.title || '')}</h2>`;
    html += renderEncyLines(data.intro || '', imgMap);
    (data.sections || []).forEach(([title, body], j) => {
      const label = `${String(j + 1).padStart(2, '0')} ـ ${title}`;
      html += `<details class="ency-section" open><summary>${esc(label)}</summary><div class="ency-body">${renderEncyLines(body, imgMap)}</div></details>`;
    });
    const numStr = `00${idx + 1}`;
    const sectorsHtml = idx
      ? renderEncyLines('@جدول:الرقم|الاختراع|القطاع;001|قبعات شعر الجداء|المنسوجات والملابس;002|الدباغة المعدنية|الجلود والكيمياء' + (idx >= 2 ? ';013|تحصين الجلود ضد الماء|الجلود' : '') + (idx >= 3 ? ';024|استخلاص مشتقات الفحم الحجري|الكيمياء والطاقة' : ''))
      : '<small>القطاع الأول: صناعة الملابس والمنسوجات.</small>';
    html += `<div class="ency-card"><h3>📚 سجل الموسوعة التراكمي</h3><div class="ency-stats"><div>المقالات المدروسة<b>${esc(numStr)}</b></div><div>السنة الحالية<b>1794</b></div><div>القطاعات المدروسة<b>${idx === 3 ? 3 : Math.min(idx + 1, 2)}</b></div></div>${sectorsHtml}</div>`;
    html += `<dialog class="ency-zoom"><button type="button" class="ency-zoom-close">إغلاق ✕</button><div class="ency-zoom-content"></div></dialog>`;
    wrap.innerHTML = html;
    container.append(wrap);

    const sections = [...wrap.querySelectorAll('.ency-section')];
    const searchEl = wrap.querySelector('.ency-search');
    const foldEl = wrap.querySelector('.ency-fold');
    if (searchEl) {
      searchEl.oninput = e => {
        const q = e.target.value.trim().toLowerCase();
        sections.forEach(s => {
          const match = !q || s.textContent.toLowerCase().includes(q);
          s.hidden = !match;
          if (q && match) s.open = true;
        });
      };
    }
    if (foldEl) {
      foldEl.onclick = () => {
        const open = sections.some(s => !s.open);
        sections.forEach(s => { s.open = open; });
      };
    }
    const weeksEl = wrap.querySelector('#encyWeeks');
    if (weeksEl) {
      weeksEl.oninput = e => {
        const n = +e.target.value;
        wrap.querySelector('#encyWeeksOut').value = n;
        wrap.querySelector('#encyShortBar').style.width = `${(n / 52) * 100}%`;
        wrap.querySelector('#encySaving').textContent = `${(100 - (n / 52) * 100).toFixed(1)}%`;
      };
    }
    const zoomDlg = wrap.querySelector('.ency-zoom');
    const zoomContent = wrap.querySelector('.ency-zoom-content');
    const zoomClose = wrap.querySelector('.ency-zoom-close');
    if (zoomClose && zoomDlg) zoomClose.onclick = () => zoomDlg.close();
    const openZoom = e => {
      const svg = e.target.closest('svg');
      if (svg && wrap.contains(svg) && !svg.closest('.ency-zoom') && zoomDlg && zoomContent) {
        zoomContent.replaceChildren(svg.cloneNode(true));
        zoomDlg.showModal();
      }
    };
    wrap.addEventListener('click', openZoom);
    wrap.addEventListener('keydown', e => { if (e.key === 'Enter') openZoom(e); });
  }

  window.renderRichEnrichment = function renderRichEnrichment(container, rawText, opts = {}) {
    container.replaceChildren();
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    if (text.trim().startsWith('@ency:')) {
      try {
        const payload = JSON.parse(text.trim().slice(6));
        renderEncyPayload(container, payload);
        return;
      } catch {}
    }

    // Split on fenced code blocks (```mermaid, ```html, ```...) or raw <svg>...</svg> / <details>...</details>
    const tokenRe = /(```(mermaid|html|svg|[a-zA-Z0-9_-]*)\n[\s\S]*?```|<svg\b[\s\S]*?<\/svg>|<details\b[\s\S]*?<\/details>)/gi;
    let last = 0;
    let match;
    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > last) {
        const chunk = document.createElement('div');
        chunk.innerHTML = renderMdBlock(text.slice(last, match.index));
        container.append(chunk);
      }
      const block = match[0];
      if (block.startsWith('```')) {
        const lang = (match[2] || '').toLowerCase();
        const inner = block.replace(/^```[^\n]*\n/, '').replace(/\n?```$/, '');
        if (lang === 'mermaid') {
          const mDiv = document.createElement('div');
          mDiv.className = 'mermaid';
          mDiv.textContent = inner;
          container.append(mDiv);
        } else if (lang === 'html') {
          const ifr = document.createElement('iframe');
          ifr.className = 'rich-widget';
          ifr.setAttribute('sandbox', 'allow-scripts');
          ifr.srcdoc = `<html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>body{margin:10px;font-family:system-ui,sans-serif;color:#222}</style></head><body>${inner}</body></html>`;
          container.append(ifr);
        } else if (lang === 'svg') {
          const sDiv = document.createElement('div');
          sDiv.innerHTML = inner;
          container.append(sDiv);
        } else {
          const pre = document.createElement('pre');
          pre.dir = 'ltr';
          const code = document.createElement('code');
          code.textContent = inner;
          pre.append(code);
          container.append(pre);
        }
      } else {
        const rawDiv = document.createElement('div');
        rawDiv.innerHTML = block;
        container.append(rawDiv);
      }
      last = tokenRe.lastIndex;
    }
    if (last < text.length) {
      const chunk = document.createElement('div');
      chunk.innerHTML = renderMdBlock(text.slice(last));
      container.append(chunk);
    }
    if (typeof opts.onRemoveImage === 'function') {
      container.querySelectorAll('figure.rich-fig[data-img-url]').forEach(fig => {
        const url = fig.dataset.imgUrl;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'fig-del-btn';
        del.title = 'حذف الصورة';
        del.setAttribute('aria-label', 'حذف الصورة');
        del.textContent = '✕';
        del.onclick = e => {
          e.preventDefault();
          e.stopPropagation();
          opts.onRemoveImage(url);
        };
        fig.append(del);
      });
    }
    runMermaid(container);
  };
})();
