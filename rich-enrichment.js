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

  window.renderRichEnrichment = function renderRichEnrichment(container, rawText, opts = {}) {
    container.replaceChildren();
    const text = String(rawText || '').replace(/\r\n/g, '\n');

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
