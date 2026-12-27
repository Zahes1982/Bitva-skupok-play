const demoTunnel = /(?:^|\.)(?:lhr\.life|lhr\.rocks|trycloudflare\.com)$/i.test(self.location.hostname);
if(demoTunnel){
  self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('battle-base:')).map(k=>caches.delete(k)));await self.clients.claim();await self.registration.unregister();})()));
}else{
importScripts('./release.js');

const scope = new URL(self.registration.scope);
const cachePrefix = 'battle-base:' + scope.pathname + ':';
const {version, assets} = self.battleBaseRelease;
const releaseCache = cachePrefix + version;
const assetURLs = assets.map(path => new URL(path, scope).href);
const assetSet = new Set(assetURLs);
const home = scope.href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(releaseCache);
    try {
      await Promise.all(assetURLs.map(async url => {
        const current = new URL(url);
        current.searchParams.set('build', version);
        const response = await fetch(current, {cache:'reload'});
        if (!response.ok) throw new Error('Release resource failed: ' + current.pathname);
        const type = response.headers.get('Content-Type') || '';
        if (current.pathname.endsWith('.js') && !/(java|ecma)script/i.test(type)) {
          throw new Error('Invalid script response: ' + current.pathname);
        }
        await cache.put(url, response);
      }));
    } catch (error) {
      await caches.delete(releaseCache);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith(cachePrefix) && name !== releaseCache)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'apply-update') event.waitUntil(self.skipWaiting());
});

async function audioRange(response, range) {
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  const file=await response.blob();
  const length=file.size;
  if(match&&(match[1]||match[2])&&length>0) {
    const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
    const end=match[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1;
    if(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start<=end&&start<length) {
      return new Response(file.slice(start,end+1),{
        status:206,
        headers:{
          'Content-Type':response.headers.get('Content-Type')||'audio/mpeg',
          'Accept-Ranges':'bytes',
          'Content-Length':String(end-start+1),
          'Content-Range':'bytes '+start+'-'+end+'/'+length
        }
      });
    }
  }
  return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+length,'Accept-Ranges':'bytes'}});
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isAppPage = request.mode === 'navigate' && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');
  if (!isAppPage && !assetSet.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(releaseCache);
    const cached=await cache.match(isAppPage ? home : request);
    if(!cached)return fetch(request);
    const range=request.headers.get('Range');
    if(range&&url.pathname.startsWith(scope.pathname+'audio/')&&url.pathname.endsWith('.mp3'))return audioRange(cached,range);
    return cached;
  })());
});

}
