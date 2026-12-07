// ƏlaçıHub service worker: tətbiq qabığını keşləyir ki, PWA internetsiz də açılsın.
// API və Cloudinary sorğularına toxunmur (başqa origin): məlumat həmişə şəbəkədən gəlir.
// Versiyanı dəyişəndə köhnə keş silinir.
const CACHE = 'elachihub-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const save = (key, res) => {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(key, copy));
  }
  return res;
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // Səhifələr: əvvəl şəbəkə (yeni versiya dərhal gəlsin), internet yoxdursa keşdəki qabıq
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => save('/', res))
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Vite faylları adında hash daşıyır, dəyişmir: əvvəl keş.
  // shortcut: köhnə deploy-ların faylları CACHE versiyası dəyişənə qədər qalır; keş böyüsə versiyanı artırın
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(req, res))));
    return;
  }

  // İkon, manifest və s.: keşdən dərhal, arxada yenilə
  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => save(req, res));
      return hit || fresh;
    })
  );
});

// Push bildirişi: server { title, body, url } göndərir
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    // Başlıqda tətbiq adı yoxdur: iOS özü "from ƏlaçıHub" əlavə edir
    self.registration.showNotification(data.title || 'Yeni bildiriş', {
      body: data.body || '',
      icon: '/icon-192.png',
      data: { url: data.url || '/' },
    })
  );
});

// Bildirişə toxunanda: açıq pəncərə varsa ona keç, yoxdursa tətbiqi aç
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const win = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (win) return win.navigate(url).then((c) => (c || win).focus());
      return self.clients.openWindow(url);
    })
  );
});
