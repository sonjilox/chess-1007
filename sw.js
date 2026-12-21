// Keep caches scoped to this game on shared GitHub Pages origins.
const prefix = 'chess-1007-' + self.registration.scope;
const cacheName = prefix + '2.3.1-web-update';
const shell = ['index.html', 'game.js', 'arena3d.js', 'styles.css', 'icon-192.png', 'manifest.json'];
const media = [
  'audio/film/score.mp3', 'audio/tempo.mp3',
  ...[1, 2, 3].map(i => 'audio/track' + i + '.mp3'),
  'audio/scream_full.mp3',
  ...['tal','hikaru','sindarov','kasparov','karpov','gukesh','fischer','magnus'].map(id => 'img/gm/' + id + '.jpg')
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...shell, ...media].map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// iOS can request a short audio byte range before starting playback.
async function rangeResponse(cached, header) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(header);
  if (!match) return cached;
  const blob = await cached.blob();
  const start = Number(match[1]);
  const end = Math.min(match[2] ? Number(match[2]) : blob.size - 1, blob.size - 1);
  if (start > end) return new Response(null, {status: 416, headers: {'Content-Range': 'bytes */' + blob.size}});
  return new Response(blob.slice(start, end + 1, blob.type), {status: 206, headers: {
    'Content-Type': blob.type, 'Accept-Ranges': 'bytes',
    'Content-Length': String(end - start + 1), 'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size
  }});
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const path = req.url.slice(self.registration.scope.length).split('?')[0] || 'index.html';
  if (!shell.includes(path) && !media.includes(path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(new URL(path, self.registration.scope));
    if (!cached) return fetch(req);
    if (req.headers.has('range')) return rangeResponse(cached, req.headers.get('range'));
    return cached;
  })());
});
