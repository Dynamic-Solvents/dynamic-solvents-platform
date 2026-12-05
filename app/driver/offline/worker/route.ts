import { DRIVER_TASK_PATH } from "../../../../lib/operations/driver-input";
const script=String.raw`
const CACHE='ds-driver-shell-v1';
const shell=new URL('${DRIVER_TASK_PATH}',self.location.origin).href;
function asset(url) {
  return url.origin===self.location.origin && !url.search && !url.hash &&
    (/^\/_next\/static\//.test(url.pathname)||/^\/assets\//.test(url.pathname)) &&
    /\.(?:css|m?js|woff2)$/.test(url.pathname);
}
async function remember(url) {
  if(!asset(new URL(url)))return;
  const cache=await caches.open(CACHE);
  const response=await fetch(url,{credentials:'omit',cache:'no-store'});
  const type=response.headers.get('content-type')||'';
  if(response.ok&&/(javascript|css|woff|octet-stream)/i.test(type)) await cache.put(url,response);
}
async function shellFetch() {
  const cache=await caches.open(CACHE);
  try {
    const response=await fetch(shell,{credentials:'omit',cache:'no-store',redirect:'error'});
    if(response.ok && (response.headers.get('content-type')||'').includes('text/html'))await cache.put(shell,response.clone());
    return response;
  } catch {
    return await cache.match(shell)||new Response('Connect to the internet to open your driver task.',{status:503});
  }
}
self.addEventListener('install',event=>event.waitUntil(shellFetch().then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('ds-driver-shell-')&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data?.type==='DRIVER_SHELL_ASSETS'&&Array.isArray(event.data.urls)){
    const urls=event.data.urls.filter(x=>typeof x==='string'&&x.length<512).slice(0,80);
    event.waitUntil(Promise.allSettled(urls.map(remember)));
  }
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(event.request.mode==='navigate'&&url.href===shell){event.respondWith(shellFetch());return;}
  if(asset(url)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);const stored=await cache.match(url.href);
      if(stored)return stored;
      // Never return or cache server actions, API data, token redirects, or RSC payloads.
      const response=await fetch(url.href,{credentials:'omit',redirect:'error'});
      if(response.ok&&/(javascript|css|woff|octet-stream)/i.test(response.headers.get('content-type')||''))
        await cache.put(url.href,response.clone());
      return response;
    })());
  }
});
`;
export function GET(){
  if(process.env.DRIVER_WORKSPACE_ENABLED!=="1") return new Response("Not found",{status:404});
  return new Response(script,{headers:{"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store",
    "Service-Worker-Allowed":DRIVER_TASK_PATH,"X-Content-Type-Options":"nosniff"}});
}
