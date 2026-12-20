/* Angel — barra da direita: Prévia (sites e jogos funcionando), Arquivos (código criado) e Tarefa (progresso e aprovações).
   PC/tela larga: coluna ao lado da conversa, abre sozinha quando chega algo novo, largura ajustável.
   Celular: puxa da borda direita (ou botão no topo). */
(() => {
  const WIDE = '(min-width: 1000px)';
  const wide = () => matchMedia(WIDE).matches;
  const st = {
    open: false, tab: 'files', preview: null, chatId: null, seen: new Map(), dismissed: new Set(),
    width: (() => { try { return Number(localStorage.getItem('angel-panel-width')) || 0; } catch { return 0; } })(),
    liveTask: null,
  };

  /* ---------- montar ---------- */
  const panel = document.createElement('aside');
  panel.id = 'sidePanel'; panel.setAttribute('aria-label', 'Painel lateral');
  panel.innerHTML = `
    <div class="sp-grip" title="Arraste para mudar a largura" aria-hidden="true"></div>
    <div class="sp-head">
      <div class="sp-tabs" role="tablist">
        <button type="button" role="tab" data-tab="preview">▶ Prévia</button>
        <button type="button" role="tab" data-tab="files">Arquivos <span class="sp-count" data-count="files"></span></button>
        <button type="button" role="tab" data-tab="task">Tarefa <span class="sp-count" data-count="task"></span></button>
      </div>
      <button type="button" class="sp-close" aria-label="Fechar painel">×</button>
    </div>
    <div class="sp-body"></div>`;
  const veil = document.createElement('div'); veil.id = 'panelVeil';
  document.getElementById('app').append(panel, veil);
  const body = panel.querySelector('.sp-body');

  const btn = document.createElement('button');
  btn.id = 'panelButton'; btn.type = 'button'; btn.setAttribute('aria-label', 'Abrir painel lateral'); btn.title = 'Prévia, arquivos e tarefa';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg><span class="sp-dot" hidden></span>';
  document.querySelector('main > header').append(btn);

  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const mkBtn = (text, fn, cls) => { const b = mk('button', text, cls); b.type = 'button'; b.onclick = fn; return b; };

  function applyWidth() {
    if (wide() && st.width) panel.style.width = Math.max(320, Math.min(st.width, innerWidth - 420)) + 'px';
    else panel.style.width = '';
  }
  function setOpen(open, tab) {
    if (tab) st.tab = tab;
    st.open = open;
    panel.setAttribute('aria-hidden', String(!open));
    panel.classList.toggle('open', open);
    veil.classList.toggle('open', open && !wide());
    document.getElementById('app').classList.toggle('panel-open', open && wide());
    btn.setAttribute('aria-pressed', String(open));
    if (open) { btn.querySelector('.sp-dot').hidden = true; applyWidth(); draw(); }
    else body.querySelector('.sp-frame-wrap')?.replaceChildren();
  }
  btn.onclick = () => setOpen(!st.open);
  panel.querySelector('.sp-close').onclick = () => { setOpen(false); if (st.lastAuto) st.dismissed.add(st.lastAuto); };
  veil.onclick = () => setOpen(false);
  panel.querySelectorAll('.sp-tabs button').forEach((b) => { b.onclick = () => { st.tab = b.dataset.tab; draw(); }; });
  addEventListener('resize', () => { if (st.open) setOpen(true); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.open && !document.querySelector('dialog[open]')) setOpen(false); });

  /* largura arrastável (PC) */
  (() => {
    const grip = panel.querySelector('.sp-grip'); let x0 = 0, w0 = 0;
    const move = (e) => { st.width = w0 + (x0 - e.clientX); applyWidth(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); document.body.classList.remove('sp-resizing'); try { localStorage.setItem('angel-panel-width', String(Math.round(st.width))); } catch { /* sem armazenamento */ } };
    grip.addEventListener('pointerdown', (e) => { if (!wide()) return; x0 = e.clientX; w0 = panel.getBoundingClientRect().width; document.body.classList.add('sp-resizing'); addEventListener('pointermove', move); addEventListener('pointerup', up); e.preventDefault(); });
  })();

  /* puxar da direita (celular) */
  (() => {
    let sx = 0, sy = 0, track = false;
    const scrollsX = (n) => { for (; n && n !== document.body && n.nodeType === 1; n = n.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 2) return true; } return false; };
    document.addEventListener('touchstart', (e) => {
      track = false;
      if (wide() || e.touches.length !== 1 || document.querySelector('dialog[open]') || document.getElementById('sidebar').classList.contains('open')) return;
      const t = e.touches[0];
      if (!st.open && (t.clientX < innerWidth * 0.45 || t.clientX > innerWidth - 12)) return;
      if (!st.open && (e.target.closest?.('input,textarea,select,.model-picker,.sp-frame-wrap') || scrollsX(e.target))) return;
      if (st.open && (e.target.closest?.('.sp-frame-wrap') || scrollsX(e.target))) return;
      sx = t.clientX; sy = t.clientY; track = true;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!track) return;
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dy) > Math.abs(dx) * 0.7 && Math.abs(dy) > 12) { track = false; return; }
      if (!st.open && dx < -60) { track = false; setOpen(true); }
      else if (st.open && dx > 60) { track = false; setOpen(false); }
    }, { passive: true });
    document.addEventListener('touchend', () => { track = false; }, { passive: true });
  })();

  /* ---------- conteúdo a partir da conversa ---------- */
  const R = () => window.angelRender;
  function collect() {
    const msgs = (typeof messages !== 'undefined' && Array.isArray(messages)) ? messages : [];
    const files = new Map(); const pages = []; let n = 0;
    for (const m of msgs) {
      if (m.role !== 'assistant' || !m.body || !R()) continue;
      const proj = R().projectFiles(m.body);
      for (const p of R().MD.parts(m.body)) {
        if (p.type !== 'code' || !p.closed || p.lang === 'angel-action' || /angel-run/.test(p.info || '')) continue;
        n++;
        const path = p.file || ('arquivo-' + n + '.' + (({ html: 'html', css: 'css', javascript: 'js', js: 'js', python: 'py', json: 'json', svg: 'svg', typescript: 'ts', bash: 'sh', sql: 'sql', markdown: 'md' })[p.lang] || 'txt'));
        files.set(path, { path, text: p.code, lang: p.lang, msg: m.id, named: !!p.file });
        const isPage = p.lang === 'html' || p.lang === 'svg' || path.endsWith('.html');
        if (isPage && (!p.file || /(^|\/)index\.html$/.test(p.file) || !proj.some((f) => /(^|\/)index\.html$/.test(f.path)))) {
          const html = p.lang === 'svg' ? '<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#fff">' + p.code + '</body>' : R().bundlePage(p.code, proj);
          pages.push({ title: p.file || 'Página ' + (pages.length + 1), html, name: p.file ? p.file.split('/').pop() : 'pagina.html', msg: m.id });
        }
      }
    }
    return { files: [...files.values()].reverse(), pages, msgs };
  }
  function taskSteps(msgs) {
    const last = msgs.map((m) => m.role).lastIndexOf('user');
    if (last < 0) return { ask: null, steps: [] };
    const steps = [];
    for (const m of msgs.slice(last + 1)) {
      if (m.role !== 'assistant') continue;
      steps.push({ kind: 'answer', label: 'Resposta de ' + ((typeof names !== 'undefined' && names[m.provider]) || m.provider || 'IA'), status: 'ok' });
      const blocks = R() ? R().MD.parts(m.body || '').filter((p) => p.type === 'code' && p.lang === 'angel-action') : [];
      blocks.forEach((p, i) => {
        let a = null; try { a = JSON.parse(p.code); } catch { /* inválida */ }
        const call = (m.tools || []).find((t) => t.block === i);
        const write = !!a && ['write_files', 'create_branch', 'create_repo', 'open_pr', 'execute_sql'].includes(a.action);
        steps.push({ kind: 'action', msg: m, block: i, write, label: (a ? a.service + ' · ' + a.action.replace(/_/g, ' ') : 'ação inválida') + (a?.repo ? ' · ' + a.repo : a?.project ? ' · ' + a.project : ''),
          status: call ? call.status : (write ? 'waiting' : 'reading'), result: call?.result, backup: call?.backup });
      });
      (m.runs || []).forEach((r) => steps.push({ kind: 'run', label: 'Código executado (bloco ' + (r.block + 1) + ')', status: r.status === 'ok' ? 'ok' : 'error' }));
    }
    if (st.liveTask) steps.push({ kind: 'live', label: st.liveTask, status: 'running' });
    return { ask: msgs[last].body, steps };
  }

  /* ---------- desenhar ---------- */
  function counts(c, t) {
    panel.querySelector('[data-count="files"]').textContent = c.files.length || '';
    const pending = t.steps.filter((s) => s.status === 'waiting').length;
    const tc = panel.querySelector('[data-count="task"]');
    tc.textContent = pending ? pending + ' p/ aprovar' : t.steps.length ? String(t.steps.length) : '';
    tc.classList.toggle('warn', pending > 0);
    btn.classList.toggle('has-pending', pending > 0);
  }
  function draw() {
    const c = collect(), t = taskSteps(c.msgs);
    counts(c, t);
    panel.querySelectorAll('.sp-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    if (!st.open) return;
    if (st.tab === 'preview') drawPreview(c);
    else if (st.tab === 'files') drawFiles(c);
    else drawTask(t);
  }
  function empty(title, text) { const d = mk('div', null, 'sp-empty'); d.append(mk('strong', title), mk('p', text)); return d; }

  function drawPreview(c) {
    if (!st.preview && c.pages.length) st.preview = c.pages.at(-1);
    if (!st.preview) { body.replaceChildren(empty('Nada para mostrar ainda', 'Quando a IA criar um site, app ou jogo, ele roda aqui.')); return; }
    const p = st.preview;
    const bar = mk('div', null, 'sp-bar');
    if (c.pages.length > 1) {
      const sel = mk('select', null, 'sp-select'); sel.setAttribute('aria-label', 'Escolher página');
      c.pages.forEach((pg, i) => { const o = mk('option', pg.title); o.value = i; if (pg.html === p.html) o.selected = true; sel.append(o); });
      sel.onchange = () => { st.preview = c.pages[sel.value]; drawPreview(c); };
      bar.append(sel);
    } else bar.append(mk('strong', p.title, 'sp-title'));
    const wrap = mk('div', null, 'sp-frame-wrap');
    const load = () => {
      const f = document.createElement('iframe');
      f.className = 'preview-frame'; f.title = 'Prévia: ' + p.title;
      f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock');
      f.setAttribute('allow', 'fullscreen; gamepad; accelerometer; gyroscope; autoplay');
      f.src = 'preview.html';
      f.addEventListener('load', () => f.contentWindow.postMessage({ angelPreview: p.html }, '*'), { once: true });
      wrap.replaceChildren(f);
    };
    const acts = mk('div', null, 'sp-actions');
    acts.append(
      mkBtn('↻', load, 'sp-icon'),
      mkBtn('⛶', () => { (wrap.requestFullscreen || wrap.webkitRequestFullscreen)?.call(wrap); }, 'sp-icon'),
      mkBtn('Baixar', () => { const a = document.createElement('a'); const u = URL.createObjectURL(new Blob([p.html], { type: 'text/html;charset=utf-8' })); a.href = u; a.download = p.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }, 'sp-text'),
    );
    acts.children[0].title = 'Recarregar'; acts.children[1].title = 'Tela cheia';
    bar.append(acts);
    body.replaceChildren(bar, wrap, mk('p', 'Roda numa caixa isolada: a página não acessa sua conta, chaves nem conversas.', 'sp-note'));
    load();
  }

  function drawFiles(c) {
    if (!c.files.length) { body.replaceChildren(empty('Nenhum arquivo ainda', 'O código e os arquivos que a IA criar nesta conversa aparecem aqui.')); return; }
    const top = mk('div', null, 'sp-bar');
    top.append(mk('strong', c.files.length + (c.files.length === 1 ? ' arquivo' : ' arquivos'), 'sp-title'));
    top.append(mkBtn('⬇ Baixar tudo (.zip)', () => {
      const u = URL.createObjectURL(R().makeZip(c.files.slice().reverse().map((f) => ({ path: f.path, text: f.text }))));
      const a = document.createElement('a'); a.href = u; a.download = 'arquivos-angel.zip'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000);
    }, 'sp-text'));
    const list = mk('div', null, 'sp-files');
    for (const f of c.files) {
      const d = document.createElement('details'); d.className = 'sp-file';
      const s = mk('summary');
      s.append(mk('span', f.path, 'sp-fname'), mk('span', (f.lang || 'texto') + ' · ' + (f.text.length > 1024 ? (f.text.length / 1024).toFixed(1) + ' KB' : f.text.length + ' B'), 'sp-fmeta'));
      d.append(s);
      const row = mk('div', null, 'sp-frow');
      const copy = mkBtn('Copiar', async () => { try { await navigator.clipboard.writeText(f.text); copy.textContent = 'Copiado'; setTimeout(() => { copy.textContent = 'Copiar'; }, 1500); } catch { toast('Selecione o código para copiar.'); } }, 'sp-text');
      row.append(copy, mkBtn('Baixar', () => { const u = URL.createObjectURL(new Blob([f.text], { type: 'text/plain;charset=utf-8' })); const a = document.createElement('a'); a.href = u; a.download = f.path.split('/').pop(); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }, 'sp-text'));
      const page = c.pages.find((p) => p.msg === f.msg && (p.title === f.path || (!f.named && p.html.includes(f.text.slice(0, 200)))));
      if (page) row.append(mkBtn('▶ Ver funcionando', () => { st.preview = page; st.tab = 'preview'; draw(); }, 'sp-text primary'));
      const pre = mk('pre'); pre.append(mk('code', f.text));
      d.append(row, pre); list.append(d);
    }
    body.replaceChildren(top, list);
  }

  const ICON = { ok: '✓', error: '✗', rejected: '–', waiting: '!', reading: '…', running: '…' };
  const LABEL = { ok: 'feito', error: 'erro', rejected: 'recusado', waiting: 'esperando sua aprovação', reading: 'lendo', running: 'em andamento' };
  function drawTask(t) {
    if (!t.ask) { body.replaceChildren(empty('Nenhuma tarefa em andamento', 'Quando você pedir algo, as etapas e as aprovações aparecem aqui.')); return; }
    const head = mk('div', null, 'sp-ask'); head.append(mk('small', 'Você pediu'), mk('p', t.ask.length > 280 ? t.ask.slice(0, 280) + '…' : t.ask));
    const ol = mk('ol', null, 'sp-steps');
    if (!t.steps.length) ol.append(Object.assign(mk('li', null, 'sp-step running'), { innerHTML: '<span class="sp-ic">…</span><span>Esperando a resposta</span>' }));
    for (const s of t.steps) {
      const li = mk('li', null, 'sp-step ' + s.status);
      li.append(mk('span', ICON[s.status] || '•', 'sp-ic'));
      const txt = mk('div', null, 'sp-stxt'); txt.append(mk('span', s.label), mk('small', LABEL[s.status] || s.status));
      if (s.backup?.startsWith('github:')) txt.append(mk('small', 'backup: ramo ' + s.backup.split(':').pop(), 'sp-backup'));
      if (s.backup?.startsWith('storage:') && window.angelCloud) txt.append(mkBtn('⬇ Baixar backup', () => angelCloud.download({ id: 'backup' }, { path: 'backup-' + s.backup.split('/').pop(), object: s.backup.slice(8) }), 'sp-text'));
      if (s.status === 'error' && s.result) txt.append(mk('small', s.result.slice(0, 300), 'sp-err'));
      if (s.status === 'waiting' && window.angelTools) {
        const row = mk('div', null, 'sp-approve');
        row.append(mkBtn('Recusar', () => angelTools.decide(s.msg, s.block, false), 'sp-text'), mkBtn('Ver e aprovar', () => {
          const card = [...document.querySelectorAll('.action-card.write')].find((x) => x.querySelector('.action-buttons'));
          if (!wide()) setOpen(false);
          card?.scrollIntoView({ behavior: 'smooth', block: 'center' }); card?.classList.add('flash'); setTimeout(() => card?.classList.remove('flash'), 1600);
        }, 'sp-text primary'));
        txt.append(row);
      }
      li.append(txt); ol.append(li);
    }
    body.replaceChildren(head, ol);
  }

  /* ---------- abrir sozinha (PC) e aviso (celular) ---------- */
  function sync() {
    const id = (typeof chat !== 'undefined' && chat) ? chat.id : null;
    const c = collect(), t = taskSteps(c.msgs);
    const lastId = c.msgs.filter((m) => m.role === 'assistant').at(-1)?.id ?? null;
    if (id !== st.chatId && st.chatId === null && id !== null && !st.seen.has(id)) {  // conversa nova acabou de ganhar id: segue normal
      st.chatId = id; st.seen.set(id, null);
    } else if (id !== st.chatId) {    // trocou de conversa: lembra o que já existia, sem abrir
      st.chatId = id; st.preview = null; st.seen.set(id, lastId);
      if (st.open && st.tab === 'preview' && !c.pages.length) st.tab = c.files.length ? 'files' : 'task';
      draw(); return;
    }
    const before = st.seen.get(id);
    st.seen.set(id, lastId);
    if (lastId != null && lastId !== before) {
      const pending = t.steps.some((s) => s.status === 'waiting');
      const fresh = c.msgs.find((m) => m.id === lastId);
      const page = c.pages.filter((p) => p.msg === lastId).at(-1);
      const hasFiles = c.files.some((f) => f.msg === lastId);
      const hasAction = t.steps.some((s) => s.kind === 'action' && s.msg?.id === lastId);
      const tab = pending ? 'task' : page ? 'preview' : hasFiles ? 'files' : hasAction ? 'task' : null;
      if (tab && fresh) {
        if (page) st.preview = page;
        const key = id + ':' + lastId; st.lastAuto = key;
        if (wide() && !st.dismissed.has(key)) setOpen(true, tab);
        else if (!st.open) { st.tab = tab; btn.querySelector('.sp-dot').hidden = false; }
      }
    }
    draw();
  }
  window.angelPanel = { open: (tab) => setOpen(true, tab), close: () => setOpen(false), sync,
    preview(html, title, name) { st.preview = { html, title: title || 'Prévia', name: name || 'pagina.html', msg: null }; setOpen(true, 'preview'); } };

  /* "Ver funcionando" dos cartões de código passa a abrir aqui */
  if (window.angelRender) window.angelRender.openPreview = window.angelPanel.preview;
  window.openPreview = window.angelPanel.preview;

  /* acompanhar a conversa */
  const wrap = (name, after) => { const f = window[name]; if (typeof f !== 'function') return; window[name] = function (...a) { const r = f.apply(this, a); try { after(...a); } catch (e) { console.error(e); } return r; }; };
  wrap('render', () => sync());
  wrap('composerLiveStart', () => { st.liveTask = 'A IA está respondendo'; draw(); });
  wrap('composerLiveEnd', () => { st.liveTask = null; draw(); });
  sync();
})();
