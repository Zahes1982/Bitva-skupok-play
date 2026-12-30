// pages-01376f833235fc14
const demoTunnel = /(?:^|\.)(?:lhr\.life|lhr\.rocks|trycloudflare\.com)$/i.test(self.location.hostname);
if (demoTunnel) {
  self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate', (event) =>
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith('battle-base:' + new URL(self.registration.scope).pathname + ':'))
            .map((k) => caches.delete(k))
        );
        await self.clients.claim();
        await self.registration.unregister();
      })()
    )
  );
} else {
  importScripts('./release.js');

  const scope = new URL(self.registration.scope);
  const cachePrefix = 'battle-base:' + scope.pathname + ':';
  const { version, assets, optional, mediaVersion, assetHashes = {}, legacyCaches = [] } = self.battleBaseRelease;
  const absolute = (path) => new URL(path, scope).href;
  const shell = cachePrefix + version;
  const media = cachePrefix + 'media:' + mediaVersion;
  // Immutable content keys survive app and media releases. Old keys cannot match changed bytes.
  const content = cachePrefix + 'content:v1';
  const legacy = legacyCaches.filter((key) => /^(?:pages-|media:)[0-9a-f]{16}$/.test(key)).map((key) => cachePrefix + key);
  const hashes = new Map(Object.entries(assetHashes).map(([path, hash]) => [absolute(path), hash]));
  const digestKey = (url, hash) => {
    const key = new URL(url);
    key.searchParams.set('__yastrix_sha256', hash);
    return key.href;
  };
  const verified = async (response, hash) => {
    const bytes = await response.clone().arrayBuffer();
    const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (value) => value.toString(16).padStart(2, '0')).join('');
    return actual === hash;
  };
  const boot = new Set(assets.map(absolute));
  const extras = new Set(optional.map(absolute));
  const cacheFor = (url) => (boot.has(url) || url.startsWith(absolute('./js/')) ? shell : media);

  async function download(url, reload = false) {
    const response = await fetch(url, { cache: reload ? 'reload' : url === scope.href ? 'no-cache' : 'default' });
    const type = response.headers.get('Content-Type') || '';
    if (
      response.status !== 200 ||
      (url.endsWith('.js') && !/(java|ecma)script/i.test(type)) ||
      (url !== scope.href && type.includes('text/html'))
    )
      throw Error('Invalid asset: ' + url);
    return response;
  }
  async function downloadVerified(url) {
    const hash = hashes.get(url);
    let response = await download(url);
    if (!hash || await verified(response, hash)) return response;
    response = await download(url, true);
    if (!(await verified(response, hash))) throw Error('Asset hash mismatch: ' + url);
    return response;
  }
  async function recoverLegacy(url, hash) {
    if (!hash || url === scope.href) return null;
    for (const name of legacy) {
      try {
        if (!await caches.has(name)) continue;
        const response = await (await caches.open(name)).match(url);
        if (response && await verified(response, hash)) return response;
      } catch { /* optional old copy unavailable */ }
    }
    return null;
  }
  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(shell);
        try {
          // Refuse to combine a stale Pages index with another release's chunks.
          const home = await downloadVerified(scope.href);
          const html = await home.clone().text();
          if (!assets.filter((path) => path.startsWith('./js/')).every((path) => html.includes(path)))
            throw Error('Stale index');
          await cache.put(scope.href, home);
          await Promise.all(
            [...boot]
              .filter((url) => url !== scope.href)
              .map((url) => resource(url, true, event))
          );
        } catch (error) {
          await caches.delete(shell);
          throw error;
        }
      })()
    );
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        const names = await caches.keys();
        await Promise.all(
          names.filter((k) => k.startsWith(cachePrefix) && ![shell, media, content, ...legacy].includes(k)).map((k) => caches.delete(k))
        );
        await self.clients.claim();
      })()
    );
  });

  // A settings download and a moving player may request the same large mesh.
  const saving = new Map();

  async function resource(url, required = false, event) {
    const hash = url === scope.href ? null : hashes.get(url);
    const key = hash ? digestKey(url, hash) : url;
    let cache;
    try {
      cache = await caches.open(hash ? content : cacheFor(url));
      const hit = await cache.match(key);
      if (hit) return hit;
    } catch (error) {
      if (required) throw error;
      return downloadVerified(url);
    }

    let entry = saving.get(key);
    if (!entry) {
      const response = recoverLegacy(url, hash).then((r) => r || downloadVerified(url));
      const stored = response.then((r) => cache.put(key, r.clone()));
      entry = { response, stored };
      saving.set(key, entry);
      const remove = () => {
        if (saving.get(key) === entry) saving.delete(key);
      };
      stored.then(remove, remove);
    }

    if (required) {
      await entry.stored;
      const saved = await cache.match(key);
      if (!saved) throw Error('Asset not cached: ' + url);
      return saved;
    }

    event?.waitUntil(entry.stored.catch(() => {}));
    return (await entry.response).clone();
  }

  async function saveAll(port) {
    let index = 0,
      done = 0,
      failed = false;
    const queue = [...extras];
    async function save() {
      while (!failed && index < queue.length) {
        const url = queue[index++];
        try {
          await resource(url, true);
        } catch {
          failed = true;
          return;
        }
        if (!failed) port.postMessage({ done: ++done, total: queue.length });
      }
    }
    await Promise.all([save(), save(), save()]);
    port.postMessage({ complete: !failed });
  }

  self.addEventListener('message', (event) => {
    if (event.data === 'apply-update') event.waitUntil(self.skipWaiting());
    if (event.data === 'save-all' && event.ports[0]) event.waitUntil(saveAll(event.ports[0]));
    if (event.data?.type === 'remember') {
      // Only accept files listed in this release, even from a previous page.
      const url = absolute(event.data.path);
      if (extras.has(url)) event.waitUntil(resource(url, false, event).catch(() => {}));
    }
  });

  async function audioRange(response, range) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    const file = await response.blob();
    const length = file.size;
    if (match && (match[1] || match[2]) && length > 0) {
      const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(length - 1, Number(match[2])) : length - 1;
      if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < length) {
        return new Response(file.slice(start, end + 1), {
          status: 206,
          headers: {
            'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
            'Accept-Ranges': 'bytes',
            'Content-Length': String(end - start + 1),
            'Content-Range': 'bytes ' + start + '-' + end + '/' + length,
          },
        });
      }
    }
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': 'bytes */' + length, 'Accept-Ranges': 'bytes' },
    });
  }

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    const isAppPage =
      request.mode === 'navigate' &&
      url.origin === scope.origin &&
      (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');
    if (!isAppPage && !boot.has(url.href) && !extras.has(url.href)) return;
    event.respondWith(
      (async () => {
        const response = await resource(isAppPage ? scope.href : url.href, false, event);
        const range = request.headers.get('Range');
        if (range && (url.pathname.startsWith(scope.pathname + 'audio/') || url.href === absolute('./assets/base/derby-reel-0205c62308c05e9b.mp4') || url.href === absolute('./assets/base/derby-reel-dfb57c3c42412bb2.webm'))) return audioRange(response, range);
        return response;
      })()
    );
  });
}
