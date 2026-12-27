/* سكينة — service worker للإشعارات
   لازم يكون على نفس المسار اللي التطبيق بيتحمّل منه، وبـ MIME صح (GitHub Pages بيبعته صح). */

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (_) { d = { body: event.data ? event.data.text() : '' }; }
  const title = d.title || 'سكينة';
  const options = {
    body: d.body || 'وصلتك حاجة جديدة',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: d.tag || 'sakina',
    renotify: true,
    dir: 'rtl',
    lang: 'ar',
    data: { url: d.url || './app.html' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './app.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.indexOf('/sakina/') >= 0) { return c.focus(); }
      }
      return self.clients.openWindow(target);
    })
  );
});
