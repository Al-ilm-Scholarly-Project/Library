'use strict';
(() => {
 const slug=location.pathname.split('/').pop().replace(/\.html$/,'');
 const total={nawjawan:216,'maulvi-bezariyat':126}[slug];
 if(!total||!('caches' in window)||!('serviceWorker' in navigator)||!isSecureContext)return;
 const cacheName='alilm-book-v1-'+slug;
 const url=p=>new URL(p,location.href).href;
 const marker=url(slug+'/.offline-ready');
 const button=document.getElementById('offlineBook'),status=document.getElementById('offlineStatus');
 button.hidden=false;
 let ready=false,busy=false;
 function state(value){ready=value;button.textContent=value?'آف لائن نقل ہٹائیں':'آف لائن محفوظ کریں';status.textContent=value?'یہ کتاب آف لائن مطالعے کے لیے محفوظ ہے۔':''}
 async function check(){const cache=await caches.open(cacheName);state(Boolean(await cache.match(marker)))}
 async function install(){
   const registration=await navigator.serviceWorker.register('../worker.js');
   await navigator.serviceWorker.ready;
   if(!registration.active)throw Error('Service worker not ready');
   await caches.delete(cacheName);
   const cache=await caches.open(cacheName);
   const paths=[slug+'.html','offline.js','page-search.js','search/'+slug+'.json',slug+'.webp?v=rtl-cover-1',...Array.from({length:total},(_,i)=>slug+'/'+(i+1)+'.json')];
   let done=0;
   try{
     // Bounded concurrency, no full-book JSON allocation and no offline marker until every page is verified.
     for(let i=0;i<paths.length;i+=4){
       const results=await Promise.allSettled(paths.slice(i,i+4).map(async path=>{
         const response=await fetch(url(path),{cache:'reload'});
         if(!response.ok)throw Error('Unable to save '+path);
         if(path.endsWith('.json')&&!path.startsWith('search/')){
           const data=await response.clone().json();
           if(typeof data.image!=='string'||!Array.isArray(data.links)||!data.image.length)throw Error('Invalid page');
         }
         if(path.startsWith('search/')){const data=await response.clone().json();if(data.schema!==1||data.slug!==slug||data.bits!==32768||!Array.isArray(data.pages)||data.pages.length!==total)throw Error('Invalid page index');}
         await cache.put(url(path),response);status.textContent='محفوظ ہو رہا ہے · '+(++done)+' / '+paths.length;
       }));
       if(results.some(r=>r.status==='rejected'))throw Error('Incomplete download');
     }
     await cache.put(marker,new Response('complete',{headers:{'Content-Type':'text/plain'}}));state(true);
   }catch(error){await caches.delete(cacheName);throw error}
 }
 button.onclick=async()=>{
   if(busy)return;
   if(!confirm(ready?'آف لائن نقل ہٹا دیں؟':'تمام '+total+' صفحات آف لائن مطالعے کے لیے محفوظ کریں؟'))return;
   const wasReady=ready;busy=true;button.disabled=true;
   try{
     const action=async()=>{await check();if(ready!==wasReady)return;if(ready){await caches.delete(cacheName);state(false)}else await install()};
     if(navigator.locks) await navigator.locks.request(cacheName,action);else await action();
   }catch(e){status.textContent='محفوظ نہیں ہو سکا۔ انٹرنیٹ اور ذخیرہ چیک کرکے دوبارہ کوشش کریں۔';}
   finally{busy=false;button.disabled=false}
 };
 check().catch(()=>{button.hidden=true});
})();

