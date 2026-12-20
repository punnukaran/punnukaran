const CACHE_NAME='punnukaran-native-v1';
const SHELL=['/','/index.html','/app.js?v=209','/config.js?v=7','/punnukaran-logo.svg?v=1','/og-share.svg'];
const REMOTE=[
 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/dist/umd/supabase.js',
 'https://unpkg.com/@supabase/supabase-js@2.58.0/dist/umd/supabase.js',
 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&display=swap',
 'https://fonts.googleapis.com/css2?family=Noto+Sans+Malayalam:wght@400;600;800&display=swap'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE_NAME);
 await Promise.all(SHELL.map(async url=>{try{await cache.add(url)}catch(e){}}));
 await Promise.all(REMOTE.map(async url=>{try{const response=await fetch(url,{mode:'no-cors'});if(response)await cache.put(url,response)}catch(e){}}));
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
  const cached=await cache.match(request,{ignoreSearch:isShell&&url.pathname!=='/app.js'});
  if(cached)return cached;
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
