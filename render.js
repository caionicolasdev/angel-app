'use strict';
/* Respostas formatadas (Markdown seguro), blocos de código com copiar/baixar,
   "Ver funcionando" para páginas, sites e jogos, e projeto em .zip.
   Nada do que a IA escreveu vira HTML na página do Angel: o texto é escapado e as páginas
   rodam só dentro de um quadro isolado (sandbox sem acesso à conta, às chaves ou às conversas). */

const MD = {
  esc(s) { return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  inline(s) {
    // s já escapado
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[+i] + '</code>');
  },
  /** Divide em partes: texto e blocos de código (```lang info). Bloco sem fechar (resposta chegando) também conta. */
  parts(src) {
    const out = [], re = /^```([^\n`]*)\n([\s\S]*?)(?:^```[ \t]*$|(?![\s\S]))/gm;
    let last = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > last) out.push({ type: 'text', text: src.slice(last, m.index) });
      const info = m[1].trim(), lang = (info.split(/\s+/)[0] || '').toLowerCase();
      const file = (/(?:^|\s)file=("?)([^"\s]+)\1/.exec(info) || [])[2] || '';
      const closed = /```[ \t]*$/.test(m[0].trimEnd());
      out.push({ type: 'code', lang, info, file, code: m[2].replace(/\n$/, ''), closed });
      last = re.lastIndex; if (m[0] === '') re.lastIndex++;
    }
    if (last < src.length) out.push({ type: 'text', text: src.slice(last) });
    return out;
  },
  block(text) {
    const lines = text.split('\n'), html = [];
    let list = null, para = [];
    const flush = () => { if (para.length) { html.push('<p>' + para.map((l) => MD.inline(MD.esc(l))).join('<br>') + '</p>'); para = []; } };
    const close = () => { if (list) { html.push('</' + list + '>'); list = null; } };
    for (const raw of lines) {
      const l = raw.replace(/\s+$/, '');
      let m;
      if (!l.trim()) { flush(); close(); continue; }
      if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { flush(); close(); const n = Math.min(4, m[1].length + 1); html.push(`<h${n}>${MD.inline(MD.esc(m[2]))}</h${n}>`); continue; }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(l.trim())) { flush(); close(); html.push('<hr>'); continue; }
      if ((m = /^>\s?(.*)$/.exec(l))) { flush(); close(); html.push('<blockquote>' + MD.inline(MD.esc(m[1])) + '</blockquote>'); continue; }
      if ((m = /^\s*[-*+]\s+(.*)$/.exec(l))) { flush(); if (list !== 'ul') { close(); html.push('<ul>'); list = 'ul'; } html.push('<li>' + MD.inline(MD.esc(m[1])) + '</li>'); continue; }
      if ((m = /^\s*(\d+)[.)]\s+(.*)$/.exec(l))) { flush(); if (list !== 'ol') { close(); html.push(`<ol start="${+m[1]}">`); list = 'ol'; } html.push('<li>' + MD.inline(MD.esc(m[2])) + '</li>'); continue; }
      if (/^\|.*\|$/.test(l.trim())) { flush(); close(); html.push('\u0001' + l.trim()); continue; }
      close(); para.push(l);
    }
    flush(); close();
    // tabelas: linhas seguidas começando com |
    const outHtml = [];
    for (let i = 0; i < html.length; i++) {
      if (!html[i].startsWith('\u0001')) { outHtml.push(html[i]); continue; }
      const rows = [];
      while (i < html.length && html[i].startsWith('\u0001')) rows.push(html[i++].slice(1));
      i--;
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => MD.inline(MD.esc(c.trim())));
      const body = rows.filter((r) => !/^\|?\s*:?-{2,}/.test(r));
      const [head, ...rest] = body;
      if (!head) continue;
      outHtml.push('<div class="md-table"><table><thead><tr>' + cells(head).map((c) => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' +
        rest.map((r) => '<tr>' + cells(r).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
    }
    return outHtml.join('');
  },
};

const LANG_LABEL = { html: 'HTML', css: 'CSS', js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript', json: 'JSON', python: 'Python', py: 'Python', kotlin: 'Kotlin', java: 'Java', dart: 'Dart', swift: 'Swift', sql: 'SQL', bash: 'Terminal', sh: 'Terminal', powershell: 'PowerShell', xml: 'XML', jsx: 'React', tsx: 'React', md: 'Markdown', yaml: 'YAML', yml: 'YAML', svg: 'SVG' };
const EXT = { html: 'html', css: 'css', js: 'js', javascript: 'js', ts: 'ts', typescript: 'ts', json: 'json', python: 'py', py: 'py', kotlin: 'kt', java: 'java', dart: 'dart', swift: 'swift', sql: 'sql', bash: 'sh', sh: 'sh', powershell: 'ps1', xml: 'xml', jsx: 'jsx', tsx: 'tsx', md: 'md', yaml: 'yml', yml: 'yml', svg: 'svg' };
const MIME = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', md: 'text/markdown' };

function safePath(p) {
  p = String(p || '').replace(/\\/g, '/').replace(/^\.?\//, '');
  if (!p || p.length > 160 || p.split('/').some((s) => !s || s === '..' || s === '.') || /[\0:*?"<>|]/.test(p)) return '';
  return p;
}
function saveText(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name.split('/').pop(); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/* ---------- .zip (sem compressão, formato padrão) ---------- */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  const d = new Date(), dt = ((d.getFullYear() - 1980) << 25) | ((d.getMonth() + 1) << 21) | (d.getDate() << 16) | (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  for (const f of files) {
    const name = enc.encode(f.path), data = enc.encode(f.text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(10, dt, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint32(12, dt, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const size = central.reduce((n, x) => n + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}

/* ---------- projeto: arquivos da resposta ---------- */
function projectFiles(body) {
  const files = [], seen = new Set();
  for (const p of MD.parts(body)) {
    if (p.type !== 'code' || !p.closed || !p.file) continue;
    const path = safePath(p.file); if (!path || seen.has(path)) continue;
    seen.add(path); files.push({ path, text: p.code, lang: p.lang });
  }
  return files;
}
/** Monta uma página só a partir do projeto: CSS e JS locais entram na própria página. */
function bundlePage(html, files) {
  if (!files.length) return html;
  const byPath = new Map(files.map((f) => [f.path.replace(/^\.\//, ''), f.text]));
  const get = (ref) => byPath.get(safePath(ref.split(/[?#]/)[0]));
  html = html.replace(/<link\b[^>]*\brel=["']?stylesheet["']?[^>]*>/gi, (tag) => {
    const href = (/\bhref=["']?([^"'\s>]+)/i.exec(tag) || [])[1]; const css = href && get(href);
    return css != null ? '<style>\n' + css + '\n</style>' : tag;
  });
  html = html.replace(/<script\b([^>]*)\bsrc=["']?([^"'\s>]+)["']?([^>]*)>\s*<\/script>/gi, (tag, a, src, b) => {
    const js = get(src); if (js == null) return tag;
    const mod = /type=["']?module/i.test(a + b) ? ' type="module"' : '';
    return '<script' + mod + '>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
  return html;
}

/* ---------- "Ver funcionando" ---------- */
let previewDlg = null;
function openPreview(html, title, downloadName) {
  if (!previewDlg) {
    previewDlg = document.createElement('dialog'); previewDlg.className = 'preview-dialog'; previewDlg.id = 'previewDialog';
    previewDlg.innerHTML = '<div class="preview-bar"><strong class="preview-title"></strong><div class="preview-actions"><button type="button" class="preview-reload">Recarregar</button><button type="button" class="preview-save">Baixar</button><button type="button" class="preview-close" aria-label="Fechar">×</button></div></div><div class="preview-frame-wrap"></div><p class="preview-note">Rodando numa caixa isolada: a página não acessa sua conta, suas chaves nem suas conversas.</p>';
    document.body.append(previewDlg);
    previewDlg.querySelector('.preview-close').onclick = () => previewDlg.close();
    previewDlg.addEventListener('close', () => previewDlg.querySelector('.preview-frame-wrap').replaceChildren());
  }
  const load = () => {
    const wrap = previewDlg.querySelector('.preview-frame-wrap');
    const f = document.createElement('iframe');
    f.className = 'preview-frame'; f.title = 'Prévia: ' + title;
    // sandbox SEM allow-same-origin: origem própria e opaca, isolada do Angel
    f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock');
    f.setAttribute('allow', 'fullscreen; gamepad; accelerometer; gyroscope; autoplay');
    f.src = 'preview.html';
    f.addEventListener('load', () => f.contentWindow.postMessage({ angelPreview: html }, '*'), { once: true });
    wrap.replaceChildren(f);
  };
  previewDlg.querySelector('.preview-title').textContent = title;
  previewDlg.querySelector('.preview-reload').onclick = load;
  previewDlg.querySelector('.preview-save').onclick = () => saveText(downloadName, html, 'text/html');
  if (!previewDlg.open) previewDlg.showModal();
  load();
}

/* ---------- desenhar uma resposta ---------- */
function codeCard(p, idx, ctx) {
  const box = el('div', undefined, 'code-card');
  const head = el('div', undefined, 'code-head');
  const label = p.file || LANG_LABEL[p.lang] || (p.lang ? p.lang : 'Código');
  head.append(el('span', label, 'code-lang'));
  const actions = el('div', undefined, 'code-actions');
  const copy = button('Copiar', async () => { try { await navigator.clipboard.writeText(p.code); copy.textContent = 'Copiado'; setTimeout(() => { copy.textContent = 'Copiar'; }, 1500); } catch { toast('Selecione o código para copiar.'); } }, 'code-btn');
  actions.append(copy);
  if (p.closed && !/angel-run/.test(p.info)) {
    const name = p.file ? p.file.split('/').pop() : 'arquivo-' + (idx + 1) + '.' + (EXT[p.lang] || 'txt');
    actions.append(button('Baixar', () => saveText(name, p.code, MIME[EXT[p.lang]] || 'text/plain'), 'code-btn'));
  }
  head.append(actions);
  const pre = el('pre'), code = el('code', p.code);
  pre.append(code);
  box.append(head, pre);
  const isPage = p.closed && (p.lang === 'html' || p.lang === 'svg' || (p.file || '').endsWith('.html')) && !/angel-run/.test(p.info);
  if (isPage && (!p.file || p.file.endsWith('index.html') || !ctx.hasIndex)) {
    const html = p.lang === 'svg' ? '<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">' + p.code + '</body>' : bundlePage(p.code, ctx.files);
    const run = button('▶ Ver funcionando', () => openPreview(html, p.file || 'Prévia', p.file ? p.file.split('/').pop() : 'pagina.html'), 'primary run-preview');
    box.append(run);
  }
  return box;
}
function renderRich(body, target, opts = {}) {
  const parts = MD.parts(body || '');
  const files = opts.live ? [] : projectFiles(body || '');
  const ctx = { files, hasIndex: files.some((f) => /(^|\/)index\.html$/.test(f.path)) };
  const frag = document.createDocumentFragment();
  parts.forEach((p, i) => {
    if (p.type === 'text') { const d = document.createElement('div'); d.className = 'md'; d.innerHTML = MD.block(p.text); frag.append(d); }
    else frag.append(codeCard(p, i, ctx));
  });
  target.replaceChildren(frag);
  if (!opts.live && files.length >= 2) {
    const bar = el('div', undefined, 'project-bar');
    bar.append(el('span', 'Projeto com ' + files.length + ' arquivos', 'project-count'));
    bar.append(button('⬇ Baixar projeto (.zip)', () => {
      const url = URL.createObjectURL(makeZip(files)); const a = document.createElement('a');
      a.href = url; a.download = 'projeto-angel.zip'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, 'secondary'));
    const index = files.find((f) => /(^|\/)index\.html$/.test(f.path));
    if (index) bar.append(button('▶ Ver funcionando', () => openPreview(bundlePage(index.text, files), 'Projeto', 'index.html'), 'primary'));
    target.append(bar);
  }
}
window.angelRender = { renderRich, makeZip, projectFiles, bundlePage, MD, openPreview };
