'use strict';
function citation(p,origin){
 const type=({book:'book',manuscript:'manuscript',article:'article',essay:'article',research:'article',audio:'song',video:'motion_picture'})[p.kind]||'webpage';
 const out={id:p.slug,type,title:[p.title,p.subtitle].filter(Boolean).join(' — '),language:p.language,URL:new URL(p.web?p.web.replace(/^\//,''):'#p/'+p.slug,origin).href};
 if(p.author)out.author=[{literal:p.author}];
 if(p.edition)out.edition=p.edition;
 if(p.publication_year&&/^\d{4}$/.test(p.publication_year))out.issued={'date-parts':[[Number(p.publication_year)]]};
 else if(p.edition){const year=p.edition.match(/\b(19\d\d|20\d\d)\b/);if(year)out.issued={'date-parts':[[Number(year[1])]]}}
 if(p.pages)out['number-of-pages']=String(p.pages);
 return out;
}
if(typeof module!=='undefined')module.exports={citation};
