'use strict';
/* Shared validation for editor and automated checks. No third-party code. */
const protectedBooks=new Set(['nawjawan','maulvi-bezariyat']);
const kinds=new Set(['book','manuscript','article','essay','review','research','reflection','audio','video','announcement','event','forthcoming']);
const langs=new Set(['en','ur','ar']);
function attachmentType(kind,name,size){
 const ext=(name.match(/\.[^.]+$/)||[''])[0].toLowerCase();
 const allowed=kind==='audio'?['.mp3','.m4a','.ogg']:kind==='video'?['.mp4','.webm']:['book','manuscript','article','essay','research','review','reflection'].includes(kind)?['.pdf']:[];
 if(!allowed.includes(ext)||!Number.isInteger(size)||size<1||size>8*1024*1024)throw Error('Choose a compatible PDF, audio or video file of at most 8 MiB.');
 return ext;
}
function attachmentBytes(ext,bytes){
 const starts=(signature,offset=0)=>signature.every((v,i)=>bytes[offset+i]===v);
 const ok=ext==='.pdf'?starts([37,80,68,70,45]):ext==='.mp3'?(starts([73,68,51])||(bytes[0]===255&&(bytes[1]&224)===224)):ext==='.ogg'?starts([79,103,103,83]):ext==='.m4a'||ext==='.mp4'?starts([102,116,121,112],4):ext==='.webm'?starts([26,69,223,163]):false;
 if(!ok)throw Error('The attachment contents do not match the selected file type.');
 return bytes;
}
function safeResource(v){
 if(typeof v!=='string'||!v.startsWith('/')||v.startsWith('//')||v.includes('\\')||v.includes('#'))return false;
 try{const u=new URL(v,'https://alilm.invalid');return u.origin==='https://alilm.invalid'&&!decodeURIComponent(v).split(/[/?]/).some(x=>x==='..'||x==='.') }catch{return false}
}
function validateEntry(p){
 if(!p||!kinds.has(p.kind)||!langs.has(p.language)||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(p.slug||'')||p.slug.length>80)throw Error('Invalid publication type, language or slug.');
 if(typeof p.title!=='string'||!p.title.trim()||p.title.length>250)throw Error('A title of 1–250 characters is required.');
 for(const [k,max] of Object.entries({author:200,subtitle:300,description:2000,category:100,edition:100,body:100000,source_url:2000,youtube:11,series:150,transcript:100000}))if(p[k]!=null&&(typeof p[k]!=='string'||p[k].length>max))throw Error('Invalid '+k);
 for(const field of ['file','reader','cover','download','web','captions','url'])if(p[field]&&!safeResource(p[field]))throw Error('Invalid publication resource: '+field);
 if(p.series_order!=null&&(!Number.isInteger(p.series_order)||p.series_order<1||p.series_order>10000))throw Error('Invalid series sequence.');
 if(p.file&&p.format){attachmentType(p.kind,'asset'+p.format,1)}
 if(p.publication_year&&!/^\d{4}$/.test(p.publication_year))throw Error('Use a four-digit publication year.');
 if(p.source_url){let u;try{u=new URL(p.source_url)}catch{throw Error('Invalid link.')};if(u.protocol!=='https:'||u.username||u.password)throw Error('Only HTTPS links without credentials are accepted.')}
 if(p.youtube&&!/^[\w-]{11}$/.test(p.youtube))throw Error('Invalid YouTube video ID.');
 if(!p.body?.trim()&&!p.source_url&&!p.youtube&&!p.reader&&!p.file&&!p.web)throw Error('Provide text, a publication link or a media URL.');
 if(!['read','download'].includes(p.access))throw Error('Invalid access mode.');
 return p;
}
function validateCatalogue(c){if(c.schema!==1||!Array.isArray(c.items))throw Error('Invalid catalogue.');const seen=new Set();for(const p of c.items){validateEntry(p);if(seen.has(p.slug))throw Error('Duplicate slug: '+p.slug);seen.add(p.slug)}for(const id of protectedBooks)if(!seen.has(id))throw Error('Protected book missing: '+id);return c}
if(typeof module!=='undefined')module.exports={validateEntry,validateCatalogue,protectedBooks,attachmentType,attachmentBytes,safeResource};

