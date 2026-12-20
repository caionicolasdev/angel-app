'use strict';
/* Barra de escrever no estilo dos apps de IA (ChatGPT, Claude, Gemini).
   - "+" abre o menu do que anexar: Fotos (galeria), Câmera, Arquivos, Skills e Gerar imagem.
   - Um botão só para os modelos ("Nemotron 3 Ultra +1"), com a lista dos escolhidos dentro.
   - Nível de esforço por modelo, guardado junto da escolha da conversa.
   - Enquanto a IA escreve, a resposta aparece aos poucos (na nuvem). */

const EFFORT_LABEL = { off: 'Rápido', low: 'Baixo', medium: 'Médio', high: 'Alto', max: 'Máximo' };
const EFFORT_HINT = {
  nvidia: { off: 'Responde direto, sem raciocinar', low: 'Pensa um pouco', medium: 'Pensa o necessário', high: 'Pensa bastante antes de responder' },
  claude: { low: 'Respostas curtas e rápidas', medium: 'Equilíbrio entre rapidez e cuidado', high: 'Cuidadoso (padrão do Claude)', max: 'O máximo de raciocínio; mais lento e mais caro' },
};
const MAX_PHOTOS = 4;
let attachments = [];           // fotos: {name, mime, data, thumb}
let textFiles = [];             // arquivos de texto: {name, text}
let pickerAnchor = 'model';     // de onde o menu de modelos foi aberto

function effortsFor(p) { return data?.capabilities?.effort?.[p] || []; }
function seesImagesC(m) {
  if (!m) return false;
  const v = data?.capabilities?.vision || {};
  if (m.provider === 'claude') return !!v.claude;
  return !!v[m.provider] && /(^|[-/])(vl|vision)([-.]|$)/i.test(m.model);
}
function shortModel(m) { return m ? modelName(m.model) : 'Escolha um modelo'; }

/* ---------- montagem da barra ---------- */
function buildComposer() {
  const form = $('sendForm');
  if (!form || $('modelButton')) return;
  const tray = el('div', undefined, 'attach-tray'); tray.id = 'attachTray'; tray.hidden = true;
  const flow = el('div', undefined, 'flow-row'); flow.id = 'flowRow';
  for (const id of ['retry', 'nextAI', 'conclude']) flow.append($(id));
  form.prepend(flow, tray);
  $('prompt').rows = 1; $('prompt').placeholder = 'Pergunte ao Angel';
  const tb = form.querySelector('.toolbar');
  const mb = button('', () => toggleModelsFrom('model'), 'cmp-pill model-pill'); mb.id = 'modelButton'; mb.type = 'button';
  mb.setAttribute('aria-haspopup', 'true'); mb.setAttribute('aria-controls', 'models');
  const eb = button('', toggleEffort, 'cmp-pill effort-pill'); eb.id = 'effortButton'; eb.type = 'button'; eb.setAttribute('aria-haspopup', 'menu');
  $('attach').hidden = true; $('currentModel').hidden = true;
  tb.insertBefore(mb, $('currentModel')); tb.insertBefore(eb, $('currentModel'));
  // impedir que o toque no botão feche e reabra o menu ao mesmo tempo
  for (const b of [mb, eb, $('plus')]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
  $('plus').title = 'Anexar'; $('plus').setAttribute('aria-label', 'Anexar fotos, arquivos ou skills'); $('plus').setAttribute('aria-controls', 'attachSheet');
  $('plus').onclick = toggleAttach;
  // menus
  const sheet = el('div', undefined, 'cmp-menu attach-sheet'); sheet.id = 'attachSheet'; sheet.hidden = true; sheet.setAttribute('role', 'menu');
  const eff = el('div', undefined, 'cmp-menu effort-menu'); eff.id = 'effortMenu'; eff.hidden = true; eff.setAttribute('role', 'menu');
  document.body.append(sheet, eff);
  // entradas de arquivo
  const photos = el('input'); photos.type = 'file'; photos.accept = 'image/*'; photos.multiple = true; photos.hidden = true; photos.id = 'photoFile';
  const camera = el('input'); camera.type = 'file'; camera.accept = 'image/*'; camera.setAttribute('capture', 'environment'); camera.hidden = true; camera.id = 'cameraFile';
  form.append(photos, camera);
  photos.onchange = () => addPhotos(photos); camera.onchange = () => addPhotos(camera);
  $('attachFile').onchange = addTextFile;
  // texto cresce até 40% da tela
  const grow = () => { const p = $('prompt'); p.style.height = 'auto'; p.style.height = Math.min(p.scrollHeight, Math.round(innerHeight * 0.4)) + 'px'; };
  $('prompt').addEventListener('input', grow); window.addEventListener('resize', grow);
  document.addEventListener('pointerdown', (e) => {
    for (const id of ['attachSheet', 'effortMenu']) if (!$(id).hidden && !$(id).contains(e.target)) closeMenu(id);
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu('attachSheet'); closeMenu('effortMenu'); } });
  window.addEventListener('resize', () => { placeMenu('attachSheet', $('plus')); placeMenu('effortMenu', $('effortButton')); });
}

function placeMenu(id, anchor) {
  const m = $(id); if (!m || m.hidden) return;
  const r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth;
  const w = Math.min(280, vw - 16);
  m.style.width = w + 'px';
  m.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
  m.style.bottom = Math.max(8, innerHeight - r.top + 8) + 'px';
  m.style.maxHeight = Math.max(120, r.top - 16) + 'px';
}
function closeMenu(id) { const m = $(id); if (m && !m.hidden) { m.hidden = true; ({ attachSheet: $('plus'), effortMenu: $('effortButton') })[id]?.setAttribute('aria-expanded', 'false'); } }
function menuItem(ic, title, sub, fn, disabled) {
  const b = button('', () => { if (disabled) return; fn(); }, 'cmp-item' + (disabled ? ' disabled' : ''));
  b.setAttribute('role', 'menuitem'); if (disabled) b.setAttribute('aria-disabled', 'true');
  const i = el('span', ic, 'cmp-ic'); const t = el('span', undefined, 'cmp-text'); t.append(el('strong', title), el('small', sub));
  b.append(i, t); return b;
}

/* ---------- menu "+" ---------- */
function toggleAttach() {
  const m = $('attachSheet');
  if (!m.hidden) { closeMenu('attachSheet'); return; }
  if (!data || busy) return;
  closeModels(); closeMenu('effortMenu');
  const active = selected[activeIndex()];
  const canSee = seesImagesC(active);
  m.replaceChildren();
  m.append(
    menuItem('🖼', 'Fotos', canSee ? 'Escolher da galeria' : 'Escolher da galeria · troque para um modelo que vê imagens', () => { closeMenu('attachSheet'); $('photoFile').click(); }),
    menuItem('📷', 'Câmera', 'Tirar uma foto agora', () => { closeMenu('attachSheet'); $('cameraFile').click(); }),
    menuItem('📄', 'Arquivos', 'Texto, código, CSV, JSON…', () => { closeMenu('attachSheet'); $('attachFile').click(); }),
  );
  if (skillList().length) m.append(menuItem('✦', 'Skills', manualSkills.size ? manualSkills.size + ' escolhida' + (manualSkills.size === 1 ? '' : 's') : 'Forçar uma habilidade', () => { closeMenu('attachSheet'); openPickerOn('skills'); }));
  if (page !== 'code' && data.image_models?.length) m.append(menuItem('✳', 'Gerar imagem', imageMode ? 'Ligado' : 'Criar uma imagem a partir do texto', () => { closeMenu('attachSheet'); openPickerOn('image'); }));
  m.hidden = false; $('plus').setAttribute('aria-expanded', 'true'); placeMenu('attachSheet', $('plus'));
  m.querySelector('button')?.focus({ preventScroll: true });
}
function openPickerOn(p) { pickerAnchor = 'plus'; if ($('models').hidden) { pickerProvider = null; $('models').hidden = false; } openProvider(p); }

/* ---------- modelos ---------- */
function activeIndex() { return Math.min(active, Math.max(0, selected.length - 1)); }
function toggleModelsFrom(where) {
  closeMenu('attachSheet'); closeMenu('effortMenu');
  if (!$('models').hidden) { closeModels(); return; }
  if (!data || busy) return;
  pickerAnchor = where; pickerProvider = null; $('models').hidden = false;
  $('modelButton').setAttribute('aria-expanded', 'true'); renderModels();
}
const baseCloseModels = closeModels;
closeModels = function () { baseCloseModels(); $('modelButton')?.setAttribute('aria-expanded', 'false'); };
const basePosition = positionModels;
positionModels = function () {
  const m = $('models'); if (m.hidden) return;
  const anchor = pickerAnchor === 'plus' ? $('plus') : $('modelButton');
  if (!anchor) return basePosition();
  const r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
  const width = Math.min(pickerProvider ? 462 : 320, vw - 16);
  m.style.width = width + 'px'; m.style.left = Math.max(8, Math.min(r.left, vw - width - 8)) + 'px';
  m.style.bottom = Math.max(8, vh - r.top + 8) + 'px'; m.style.maxHeight = Math.max(140, r.top - 16) + 'px';
};
const baseRenderModels = renderModels;
renderModels = function () {
  baseRenderModels();
  const menuEl = $('providerMenu');
  if (!menuEl || !selected.length) return;
  // "Nesta conversa": quem está escolhido, quem responde agora e o esforço de cada um
  const box = el('div', undefined, 'chosen-list'); box.id = 'chosenList';
  box.append(el('div', selected.length > 1 ? 'Nesta conversa · toque para escolher quem responde' : 'Nesta conversa', 'chosen-title'));
  selected.forEach((m, i) => {
    const row = button('', async () => { if (busy || i === active) return; active = i; renderSelected(); renderModels(); try { await saveSelection(); } catch (e) { toast(e.message); } }, 'chosen-row' + (i === activeIndex() ? ' active' : ''));
    row.setAttribute('role', 'radio'); row.setAttribute('aria-checked', String(i === activeIndex()));
    row.append(el('span', undefined, 'dot ' + m.provider));
    const t = el('span', undefined, 'chosen-name'); t.append(el('strong', modelName(m.model)), el('small', names[m.provider] + (m.effort ? ' · esforço ' + EFFORT_LABEL[m.effort].toLowerCase() : '') + (i === activeIndex() ? ' · responde' : '')));
    row.append(t);
    if (selected.length > 1) {
      const x = button('×', async (e) => { e.stopPropagation(); await toggleModel(m.provider, m.model); }, 'chosen-remove');
      x.setAttribute('aria-label', 'Tirar ' + modelName(m.model)); row.append(x);
    }
    box.append(row);
  });
  for (const old of $('models').querySelectorAll('.chosen-list')) old.remove();
  menuEl.before(box);
  // no celular, um painel de cada vez: lista principal → fornecedor (com voltar)
  const drill = !!pickerProvider && document.documentElement.clientWidth < 600;
  $('models').classList.toggle('drill', drill);
  let back = $('pickerBack');
  if (!back) { back = button('‹', () => { pickerProvider = null; renderModels(); }, 'picker-back'); back.id = 'pickerBack'; back.setAttribute('aria-label', 'Voltar para a lista de modelos'); $('modelSub').querySelector('.picker-subhead')?.prepend(back); }
  back.hidden = !drill;
  positionModels();
};

/* ---------- esforço ---------- */
function toggleEffort() {
  const menuEl = $('effortMenu');
  if (!menuEl.hidden) { closeMenu('effortMenu'); return; }
  if (!data || busy) return;
  closeModels(); closeMenu('attachSheet');
  const i = activeIndex(), m = selected[i]; if (!m) return;
  const levels = effortsFor(m.provider); if (!levels.length) return;
  menuEl.replaceChildren(el('div', 'Esforço · ' + modelName(m.model), 'cmp-head'));
  const choose = async (v) => {
    selected[i] = v ? { ...m, effort: v } : { provider: m.provider, model: m.model };
    closeMenu('effortMenu'); renderSelected();
    try { await saveSelection(); } catch (e) { toast(e.message); }
  };
  const def = menuItem(m.effort ? '○' : '●', 'Padrão', 'O modelo decide', () => choose(null)); def.setAttribute('role', 'menuitemradio'); def.setAttribute('aria-checked', String(!m.effort));
  menuEl.append(def);
  for (const v of levels) {
    const it = menuItem(m.effort === v ? '●' : '○', EFFORT_LABEL[v], EFFORT_HINT[m.provider]?.[v] || '', () => choose(v));
    it.setAttribute('role', 'menuitemradio'); it.setAttribute('aria-checked', String(m.effort === v)); menuEl.append(it);
  }
  menuEl.hidden = false; $('effortButton').setAttribute('aria-expanded', 'true'); placeMenu('effortMenu', $('effortButton'));
}

/* ---------- anexos ---------- */
async function shrink(file, max, quality) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close();
  return cv.toDataURL('image/jpeg', quality);
}
async function addPhotos(input) {
  const files = [...input.files]; input.value = '';
  if (!files.length || busy) return;
  for (const f of files) {
    if (attachments.length >= MAX_PHOTOS) { toast('No máximo ' + MAX_PHOTOS + ' fotos por mensagem.'); break; }
    if (!f.type.startsWith('image/')) { toast(f.name + ': não é uma imagem.'); continue; }
    if (f.size > 40 * 1024 * 1024) { toast(f.name + ': foto acima de 40 MB.'); continue; }
    try {
      const big = await shrink(f, 1568, 0.85), thumb = await shrink(f, 240, 0.7);
      attachments.push({ name: f.name || 'foto.jpg', mime: 'image/jpeg', data: big.split(',')[1], thumb });
    } catch { toast('Não consegui abrir ' + (f.name || 'a foto') + '.'); }
  }
  if (attachments.length && !seesImagesC(selected[activeIndex()])) toast('O modelo escolhido não enxerga imagens. Troque para o Claude ou o Nemotron Super VL antes de enviar.');
  renderSelected(); $('prompt').focus();
}
async function addTextFile() {
  const input = $('attachFile'), file = input.files[0]; input.value = '';
  if (!file || busy) return;
  try {
    if (file.size > ATTACH_CAP) throw Error('Arquivo acima de 40 MB, o teto técnico do navegador. Divida o arquivo.');
    const raw = await file.text();
    if (raw.includes('\u0000')) throw Error('Esse arquivo não é texto. Para fotos, use "Fotos" ou "Câmera".');
    textFiles.push({ name: file.name, text: raw }); renderSelected(); $('prompt').focus();
  } catch (e) { toast(e.message); }
}
function renderTray() {
  const t = $('attachTray'); if (!t) return;
  t.replaceChildren();
  attachments.forEach((a, i) => {
    const box = el('div', undefined, 'tray-photo'); const im = el('img'); im.src = a.thumb; im.alt = a.name; box.append(im);
    const x = button('×', () => { attachments.splice(i, 1); renderSelected(); }, 'tray-x'); x.setAttribute('aria-label', 'Tirar ' + a.name); box.append(x); t.append(box);
  });
  textFiles.forEach((f, i) => {
    const c = button('📄 ' + f.name + ' ×', () => { textFiles.splice(i, 1); renderSelected(); }, 'tray-chip'); c.setAttribute('aria-label', 'Tirar ' + f.name); t.append(c);
  });
  for (const id of manualSkills) { const c = button('✦ ' + skillName(id) + ' ×', () => { manualSkills.delete(id); renderSelected(); }, 'tray-chip skill'); t.append(c); }
  if (imageMode) {
    const im = imageList().find((x) => x.model === imageChoice);
    t.append(button('✳ Gerar imagem · ' + (im?.label || 'Automático') + ' ×', () => { clearImageMode(); renderSelected(); }, 'tray-chip image'));
  }
  t.hidden = !t.children.length;
}

/* ---------- integração com o envio ---------- */
function composerReady(follow) {
  if (follow) return true;
  if (attachments.length && !seesImagesC(selected[activeIndex()])) { toast('O modelo escolhido não enxerga imagens. Troque para o Claude ou o Nemotron Super VL, ou tire as fotos.'); return false; }
  return true;
}
function composerText(t, follow) {
  if (follow || !textFiles.length) return t;
  return (t + textFiles.map((f) => '\n\nArquivo: ' + f.name + '\n---\n' + f.text + '\n---').join('')).trim();
}
function composerHasContent() { return attachments.length > 0 || textFiles.length > 0; }
function composerExtras(m, follow) {
  const x = {};
  if (m?.effort) x.effort = m.effort;
  if (!follow && attachments.length) { x.images = attachments.map((a) => ({ mime: a.mime, data: a.data })); x.thumbs = attachments.map((a) => a.thumb); }
  if (window.angelCloud) x.stream = true;
  return x;
}
function composerSent(follow) { if (follow) return; attachments = []; textFiles = []; renderTray(); const p = $('prompt'); p.style.height = 'auto'; }

/* Resposta aparecendo enquanto a IA escreve */
const live = { box: null, body: null, text: '', draft: null, raf: 0 };
function composerLiveStart(m, t, follow) {
  if (!follow) { live.draft = $('prompt').value; $('prompt').value = ''; $('prompt').style.height = 'auto'; }
  const c = $('content'); if (!c) return;
  let w = c.querySelector('.wrap');
  if (!w) { c.querySelector('.empty')?.remove(); w = el('div', undefined, 'wrap'); c.append(w); }
  if (!follow && t) {
    const u = el('article', undefined, 'message user live-user');
    if (attachments.length) { const g = el('div', undefined, 'msg-photos'); for (const a of attachments) { const im = el('img'); im.src = a.thumb; im.alt = a.name; g.append(im); } u.append(g); }
    u.append(el('div', t, 'body')); w.append(u);
  }
  const a = el('article', undefined, 'message assistant live');
  const who = el('div', undefined, 'who'); who.append(providerIcon(m.provider), el('span', names[m.provider] + ' · ' + modelName(m.model)));
  const body = el('div', undefined, 'body'); body.append(el('span', undefined, 'typing'));
  a.append(who, body); w.append(a);
  live.box = a; live.body = body; live.text = '';
  requestAnimationFrame(() => { c.scrollTop = c.scrollHeight; });
}
window.angelLive = {
  thinking() { if (live.body && !live.text) { live.body.replaceChildren(el('span', 'Pensando', 'thinking-label'), el('span', undefined, 'typing')); } },
  switched(sw) {
    const from = modelName(sw.from), to = modelName(sw.to);
    toast(from + ' está fora do ar na NVIDIA. Respondendo com o ' + to + '.');
    const who = live.box?.querySelector('.who span:last-child'); if (who) who.textContent = 'NVIDIA · ' + to;
    if (live.box && !live.box.querySelector('.switch-note')) live.box.querySelector('.who')?.after(el('div', from + ' fora do ar · trocado automaticamente', 'switch-note'));
  },
  delta(piece) {
    if (!live.body) return;
    const c = $('content'), atEnd = c.scrollHeight - c.scrollTop - c.clientHeight < 80;
    live.text += piece;
    if (!live.raf) live.raf = requestAnimationFrame(() => {
      live.raf = 0; if (!live.body) return;
      if (window.angelRender) { live.body.classList.add('rich'); angelRender.renderRich(live.text, live.body, { live: true }); } else live.body.textContent = live.text;
      if (atEnd) c.scrollTop = c.scrollHeight;
    });
  },
};
function composerLiveEnd() { live.box?.remove(); document.querySelector('.live-user')?.remove(); live.box = null; live.body = null; live.text = ''; live.draft = null; }
/* Falhou: devolve o texto para a caixa (se a mensagem já foi salva, o app limpa de novo) */
function composerFailed() { if (live.draft !== null && !$('prompt').value.trim()) { $('prompt').value = live.draft; $('prompt').dispatchEvent(new Event('input')); } }

/* Fotos nas mensagens já enviadas */
const baseExtras = renderMessageExtras;
renderMessageExtras = function (m, a) {
  if (m.role !== 'user' && window.angelRender) { const b = a.querySelector('.body'); if (b) { b.classList.add('rich'); angelRender.renderRich(m.body, b, { message: m }); } }
  if (Array.isArray(m.attachments) && m.attachments.length) {
    const g = el('div', undefined, 'msg-photos');
    for (const src of m.attachments) { if (typeof src !== 'string' || !src.startsWith('data:image/')) continue; const im = el('img'); im.src = src; im.alt = 'Foto enviada'; g.append(im); }
    a.querySelector('.body')?.before(g);
  }
  return baseExtras(m, a);
};

/* Rótulos dos botões */
const baseRenderSelected = renderSelected;
renderSelected = function () {
  baseRenderSelected();
  buildComposer();
  const i = activeIndex(), m = selected[i], mb = $('modelButton'), eb = $('effortButton');
  if (!mb) return;
  mb.replaceChildren();
  if (imageMode) { mb.append(el('span', undefined, 'dot nvidia'), el('span', 'Gerar imagem', 'pill-text')); }
  else {
    if (m) mb.append(el('span', undefined, 'dot ' + m.provider));
    mb.append(el('span', shortModel(m), 'pill-text'));
    if (selected.length > 1) mb.append(el('span', '+' + (selected.length - 1), 'pill-more'));
  }
  mb.append(el('span', '▾', 'pill-caret'));
  mb.setAttribute('aria-label', 'Modelos: ' + (m ? modelName(m.model) + ' responde' : 'nenhum') + (selected.length > 1 ? ', ' + selected.length + ' escolhidos' : ''));
  mb.dataset.count = String(selected.length); mb.disabled = busy;
  const levels = m ? effortsFor(m.provider) : [];
  eb.hidden = imageMode || !levels.length;
  eb.replaceChildren(el('span', '⚡', 'pill-ic'), el('span', m?.effort ? EFFORT_LABEL[m.effort] : 'Padrão', 'pill-text'), el('span', '▾', 'pill-caret'));
  eb.setAttribute('aria-label', 'Esforço: ' + (m?.effort ? EFFORT_LABEL[m.effort] : 'padrão'));
  eb.disabled = busy;
  if (!imageMode) $('prompt').placeholder = 'Pergunte ao Angel';
  const send = $('sendForm').querySelector('.send');
  send.disabled = busy || !selected.length;
  $('flowRow').hidden = [$('retry'), $('nextAI'), $('conclude')].every((b) => b.hidden);
  renderTray();
};

/* A IA continua sozinha depois das ações (leituras feitas ou mudança aprovada/recusada). */
async function continueTools() {
  if (busy || !chat || !selected.length) return;
  busy = true; renderSelected();
  const m = selected[activeIndex()];
  $('status').textContent = names[m.provider] + ' · continuando';
  composerLiveStart(m, '', true);
  try {
    const r = await api('send', { chat: chat.id, provider: m.provider, model: m.model, tool_continue: true, ...composerExtras(m, true) });
    messages = r.messages; await refresh(); chat = data.chats.find((c) => c.id === chat.id); render();
  } catch (e) {
    toast(e.message);
    try { messages = await api('chat/' + chat.id); render(); } catch { /* sem conexão */ }
  } finally { composerLiveEnd(); busy = false; $('status').textContent = idleStatus(); renderSelected(); }
}
