const CACHE_NAME='punnukaran-native-v27';
const SHELL=['/','/index.html','/app.js?v=221','/config.js?v=7','/supabase.js?v=1','/punnukaran-logo.svg?v=1','/og-share.svg'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE_NAME);
 await Promise.all(SHELL.map(async url=>{try{await cache.add(url)}catch(e){}}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('punnukaran-native-')&&k!==CACHE_NAME).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 const isShell=url.origin===self.location.origin;
 const isRemoteScript=/cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com/.test(url.hostname);
 if(!isShell&&!isRemoteScript)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  const cached=await cache.match(request);
  if(isRemoteScript&&cached)return cached;
  try{
   const response=await fetch(request);
   if(response&&(response.ok||response.type==='opaque'))cache.put(request,response.clone()).catch(()=>{});
   return response;
  }catch(error){
   if(cached)return cached;
   throw error;
  }
 })());
});
