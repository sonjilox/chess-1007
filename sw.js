// Keep caches scoped to this game on shared GitHub Pages origins.
const prefix = 'chess-1007-' + self.registration.scope;
const cacheName = prefix + '2.5.4-archive-1';
const shell = ['index.html', 'game.js', 'styles.css', 'icon-192.png', 'manifest.json'];
// Refresh these digests when replacing a bundled media file.
const mediaDigests = new Map([
  ['audio/film/score.mp3', '2201f4b0d0a8161c094af08950b08e9c1cfdc70f320f06e201e0a69b9d901637'],
  ['audio/tempo.mp3', 'ae1e6fbedd36b0d279bb8e14648a9190100872011e510d30533cb92a5e3e4908'],
  ['audio/track1.mp3', 'fd8b5eaa508a43d847fef3184eb0f19bb5c08f9baf74448c4f4255f8f412d2ad'],
  ['audio/track2.mp3', 'c3644d79360ed09d3e2d180e560e65e4aea5c7afaea06884bcfda67e939d50ea'],
  ['audio/track3.mp3', 'ca4b5a8e6361fb8a64d8aaef905a500c5047bb9eeff92cbabf284278fe371e6d'],
  ['audio/scream_full.mp3', 'ec8cd14db9f7f61eaca1aa804204c7797846f847220300bc1e6987c7dee186d4'],
  ['img/gm/tal.jpg', '347eb57b0878c052e9226330ea4f115f87830b9485f842bd026def5fc42606e3'],
  ['img/gm/hikaru.jpg', '613d25779bdc2ee1ba5f0fc8d530f282fd2b7abc693ab6196daf2bf56b142476'],
  ['img/gm/sindarov.jpg', 'df30a0a1d3fa25def6ee487ebc610f610678ffb2c3d378e589f3bc50f059f47f'],
  ['img/gm/kasparov.jpg', '4d7498c0b7c9abed456dcda3ec7ef16b98424948d861ee32152805a507857ac4'],
  ['img/gm/karpov.jpg', 'c83264340a8c5ec1ac8ce9d6235c9694196e8468cf881ac3357ae28aaa78efeb'],
  ['img/gm/gukesh.jpg', '522d6c7a840af0f5655c463e06fd47c7c86406042d87f0fe22080e6fc4cd11db'],
  ['img/gm/fischer.jpg', '0a28706ff6e0c646b1f1d8fcff9a3e9fe1ad78b25f766427b1ecd4c78a10e36f'],
  ['img/gm/magnus.jpg', '1a13cfbed4696758b32e44e8f7233b909db19b2c948103132b49ef8a4b5e19b5'],
]);
const media = [...mediaDigests.keys()];

async function reuseMedia(previous, cache, url, digest) {
  const cached = previous && await previous.match(url);
  if (cached) {
    const bytes = await cached.clone().arrayBuffer();
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('') === digest) {
      await cache.put(url, cached);
      return;
    }
  }
  await cache.add(new Request(url, {cache: 'reload'}));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const previousName = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName).pop();
    const previous = previousName && await caches.open(previousName);
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})));
    for (const [path, digest] of mediaDigests) {
      await reuseMedia(previous, cache, new URL(path, self.registration.scope), digest);
    }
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
