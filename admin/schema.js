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
function validateEntry(p){
 if(!p||!kinds.has(p.kind)||!langs.has(p.language)||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(p.slug||'')||p.slug.length>80)throw Error('Invalid publication type, language or slug.');
 if(typeof p.title!=='string'||!p.title.trim()||p.title.length>250)throw Error('A title of 1–250 characters is required.');
 for(const [k,max] of Object.entries({author:200,subtitle:300,description:2000,category:100,edition:100,body:100000,source_url:2000,youtube:11}))if(p[k]!=null&&(typeof p[k]!=='string'||p[k].length>max))throw Error('Invalid '+k);
 if(p.publication_year&&!/^\d{4}$/.test(p.publication_year))throw Error('Use a four-digit publication year.');
 if(p.source_url){let u;try{u=new URL(p.source_url)}catch{throw Error('Invalid link.')};if(u.protocol!=='https:'||u.username||u.password)throw Error('Only HTTPS links without credentials are accepted.')}
 if(p.youtube&&!/^[\w-]{11}$/.test(p.youtube))throw Error('Invalid YouTube video ID.');
 if(!p.body?.trim()&&!p.source_url&&!p.youtube&&!p.reader&&!p.file&&!p.web)throw Error('Provide text, a publication link or a media URL.');
 if(!['read','download'].includes(p.access))throw Error('Invalid access mode.');
 return p;
}
function validateCatalogue(c){if(c.schema!==1||!Array.isArray(c.items))throw Error('Invalid catalogue.');const seen=new Set();for(const p of c.items){validateEntry(p);if(seen.has(p.slug))throw Error('Duplicate slug: '+p.slug);seen.add(p.slug)}for(const id of protectedBooks)if(!seen.has(id))throw Error('Protected book missing: '+id);return c}
if(typeof module!=='undefined')module.exports={validateEntry,validateCatalogue,protectedBooks,attachmentType};
