'use strict';
const shell='alilm-shell-v3.3',content='alilm-content-v2';
const base=self.registration.scope;
const files=['./','index.html','library.js','style.css','mark.svg','catalog.json','manifest.webmanifest','privacy/'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(shell);
 await cache.addAll(files.map(path=>new URL(path,base).href));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('alilm-shell-')&&name!==shell)await caches.delete(name);
 await self.clients.claim();
})()));
async function bookFallback(request){
 const resource=new URL(request.url).pathname.slice(new URL(base).pathname.length);
 for(const slug of ['nawjawan','maulvi-bezariyat']){
  if(resource==='books/'+slug+'.html'||resource==='books/offline.js'||resource==='books/page-search.js'||resource==='books/search/'+slug+'.json'||resource==='books/'+slug+'.webp'||new RegExp('^books/'+slug+'/[0-9]+\\.json$').test(resource)){
   const cache=await caches.open('alilm-book-v1-'+slug);
   if(await cache.match(new URL('books/'+slug+'/.offline-ready',base).href)){
    const response=await cache.match(request);if(response)return response;
   }
  }
 }
 return null;
}
function offlineResponse(saved){const h=new Headers(saved.headers);h.set('X-AlIlm-Offline','1');return new Response(saved.body,{status:200,headers:h})}
async function serve(request){
 const url=new URL(request.url);
 const resource=url.pathname.slice(new URL(base).pathname.length);
 const isShell=files.includes(resource)||resource==='';
 const cache=await caches.open(isShell?shell:content);
 const key=isShell?url.origin+url.pathname:request.url;
 const saved=await cache.match(key);
 if(!isShell&&saved){
  const range=request.headers.get('Range');
  if(!range)return saved;
  const m=/^bytes=(\d+)-(\d*)$/.exec(range),body=await saved.blob();
  if(!m||+m[1]>=body.size)return new Response(null,{status:416});
  const from=Number(m[1]),to=m[2]?Math.min(+m[2],body.size-1):body.size-1;
  if(to<from)return new Response(null,{status:416});
  return new Response(body.slice(from,to+1),{status:206,headers:{'Content-Type':body.type,'Content-Range':'bytes '+from+'-'+to+'/'+body.size,'Content-Length':to-from+1,'Accept-Ranges':'bytes'}});
 }
 try{
  const response=await fetch(request);
  if(isShell&&response.status===200){
   if(resource==='catalog.json'){try{const c=await response.clone().json();if(c.schema!==1||!Array.isArray(c.items)||c.items.some(p=>!p||typeof p.title!=='string'||!p.slug))throw Error();await cache.put(key,response.clone())}catch{return saved?offlineResponse(saved):new Response('Invalid catalogue',{status:503})}}
   else await cache.put(key,response.clone());
  }
  return response;
 }catch{return saved?(resource==='catalog.json'?offlineResponse(saved):saved):await bookFallback(request)||new Response('Offline',{status:503})}
}
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&event.request.url.startsWith(base)&&!event.request.url.startsWith(new URL('admin/',base).href))event.respondWith(serve(event.request));
});


