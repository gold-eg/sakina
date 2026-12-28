/* سكينة — service worker للإشعارات
   لازم يكون على نفس المسار اللي التطبيق بيتحمّل منه (gold-eg.github.io/sakina/sw.js).
   مهمته: يعرض الإشعار، ولما تدوس عليه يفتح المحادثة اللي الإشعار عنها. */

const SCOPE = self.registration ? self.registration.scope : '/sakina/';
const TAP_CACHE = 'sakina-tap';
const TAP_KEY = '/sakina-tap/last';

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
    data: { url: d.url || './app.html', tag: d.tag || '', m: d.m || null, c: d.c || null }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

function absUrl(p) {
  try { return new URL(p || './app.html', SCOPE).href; }
  catch (_) { return SCOPE + 'app.html'; }
}

/* بنحفظ آخر تارجت في الكاش كمان، عشان لو النظام فتح التطبيق بنفسه
   (WebAPK / TWA) من غير اللينك، التطبيق يقراه ويفتح المحادثة. */
async function rememberTap(rec) {
  try {
    const cache = await caches.open(TAP_CACHE);
    await cache.put(TAP_KEY, new Response(JSON.stringify(rec), {
      headers: { 'Content-Type': 'application/json' }
    }));
  } catch (_) {}
}

self.addEventListener('notificationclick', (event) => {
  try { event.notification.close(); } catch (_) {}

  const data = (event.notification && event.notification.data) || {};
  const tag = data.tag || '';
  let m = data.m || null;
  let c = data.c || null;

  try {
    const u = new URL(data.url || './app.html', SCOPE);
    m = m || u.searchParams.get('m');
    c = c || u.searchParams.get('c');
  } catch (_) {}

  /* لو الإشعار جاي من دالة الإرسال القديمة، معرّف المحادثة بيكون في الـ tag: msg-<matchId> */
  if (!m && !c && tag.indexOf('msg-') === 0) m = tag.slice(4);

  const target = absUrl('./app.html' + (m ? ('?m=' + encodeURIComponent(m))
                                          : (c ? ('?c=' + encodeURIComponent(c)) : '')));

  event.waitUntil((async () => {
    await rememberTap({ m, c, tag, ts: Date.now() });

    let list = [];
    try { list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); } catch (_) { list = []; }
    const appWin = list.filter((x) => x.url.indexOf(SCOPE + 'app') === 0 || x.url.indexOf('/sakina/app') === 0);

    if ((m || c) && appWin.length) {
      /* التطبيق مفتوح: نوديه على المحادثة نفسها */
      try { await appWin[0].navigate(target); } catch (_) {}
      try { await appWin[0].focus(); } catch (_) {}
      return;
    }
    if (appWin.length) {
      try { appWin[0].postMessage({ type: 'sakina-open', m, c, tag }); } catch (_) {}
      try { await appWin[0].focus(); } catch (_) {}
      return;
    }
    /* مفيش نافذة للتطبيق: بنفتح واحدة على اللينك الصح */
    try { await self.clients.openWindow(target); }
    catch (_) {
      try { await self.clients.openWindow(SCOPE); } catch (_) {}
    }
  })());
});
