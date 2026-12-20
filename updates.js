'use strict';
/* Aviso de atualização do Angel Nuvem.
   O site publica version.json a cada versão. O app compara com a versão que abriu:
   se houver uma nova, mostra o aviso com as novidades e o botão "Atualizar agora".
   Depois de atualizar, mostra uma vez o que mudou. Nada atualiza sozinho no meio de uma conversa. */
(() => {
  const loaded = document.querySelector('meta[name="angel-version"]')?.content || '';
  const SEEN = 'angel-seen-version';
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* modo privado */ } } };
  let shown = '';

  async function latest() {
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return null;
      const v = await r.json();
      return v && typeof v.version === 'string' ? v : null;
    } catch { return null; }
  }
  function card(kind, info, actions) {
    document.getElementById('updateCard')?.remove();
    const box = document.createElement('section');
    box.id = 'updateCard'; box.className = 'update-card ' + kind; box.setAttribute('role', kind === 'new' ? 'alert' : 'status');
    const head = document.createElement('div'); head.className = 'update-head';
    const badge = document.createElement('span'); badge.className = 'update-badge'; badge.textContent = kind === 'new' ? 'Atualização disponível' : 'Novidades';
    const title = document.createElement('strong'); title.textContent = 'Angel ' + info.version + (info.title ? ' · ' + info.title : '');
    head.append(badge, title);
    const list = document.createElement('ul');
    for (const n of (Array.isArray(info.notes) ? info.notes : []).slice(0, 8)) { const li = document.createElement('li'); li.textContent = String(n); list.append(li); }
    const row = document.createElement('div'); row.className = 'update-actions';
    for (const [label, fn, primary] of actions) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (primary) b.className = 'primary';
      b.onclick = () => fn(b); row.append(b);
    }
    box.append(head, list, row);
    document.body.append(box);
    return box;
  }
  async function apply(btn) {
    if (typeof busy !== 'undefined' && busy) { btn.textContent = 'Espere a resposta terminar'; setTimeout(() => { btn.textContent = 'Atualizar agora'; }, 2500); return; }
    btn.disabled = true; btn.textContent = 'Atualizando…';
    const v = await latest();
    // busca de novo cada arquivo do site, ignorando a cópia guardada pelo navegador
    const files = (v?.files || ['index.html']).filter((f) => /^[\w.-]+$/.test(f));
    await Promise.all([...files, 'sw.js'].map((f) => fetch(f, { cache: 'reload' }).catch(() => null)));
    try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch { /* sem service worker */ }
    location.reload();
  }
  async function check() {
    if (!loaded) return;
    const v = await latest();
    if (!v || v.version === loaded || v.version === shown) return;
    shown = v.version;
    card('new', v, [
      ['Depois', () => document.getElementById('updateCard')?.remove()],  // volta a avisar na próxima vez que abrir o app
      ['Atualizar agora', apply, true],
    ]);
  }
  async function whatsNew() {
    if (!loaded) return;
    const seen = store.get(SEEN);
    store.set(SEEN, loaded);
    if (!seen || seen === loaded) return;  // primeira vez neste aparelho: nada a mostrar
    const v = await latest();
    if (!v || v.version !== loaded) return;
    card('done', v, [['Entendi', () => document.getElementById('updateCard')?.remove(), true]]);
  }
  window.angelUpdates = { check, whatsNew };
  setTimeout(() => { whatsNew().then(check); }, 4000);
  setInterval(check, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
})();
