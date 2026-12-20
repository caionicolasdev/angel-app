// Service worker do Angel Nuvem: só notificações. Não guarda mensagens nem respostas no aparelho.
const FN = 'https://jlqizknuefiueqjfilvz.supabase.co/functions/v1/angel/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const opts = { body: d.body || '', icon: 'assets/icon.png', badge: 'assets/badge.png', data: d, tag: d.approve_token ? 'acesso-' + d.user_email : undefined, renotify: !!d.approve_token };
  if (d.approve_token) opts.actions = [{ action: 'approve', title: 'Autorizar' }, { action: 'open', title: 'Ver pedido' }];
  e.waitUntil(self.registration.showNotification(d.title || 'Angel', opts));
});

self.addEventListener('notificationclick', (e) => {
  const d = e.notification.data || {};
  e.notification.close();
  if (e.action === 'approve' && d.approve_token) {
    e.waitUntil(fetch(FN + 'approve-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: d.approve_token }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        return self.registration.showNotification(r.ok ? 'Acesso liberado' : 'Não foi possível liberar', { body: r.ok ? `${d.user_email} já pode usar o Angel.` : (j.error || 'Libere pelo painel de administração.'), icon: 'assets/icon.png' });
      })
      .catch(() => self.registration.showNotification('Sem conexão', { body: 'Libere pelo painel de administração.', icon: 'assets/icon.png' })));
    return;
  }
  const url = new URL(d.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
