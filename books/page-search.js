'use strict';
(function(){
 const bits=32768;
 const norm=s=>{let out='';for(const c of s.normalize('NFKD').replace(/[يى]/g,'ی').replace(/ك/g,'ک'))if(c>='\u0600'&&c<='\u06ff'&&/\p{L}/u.test(c)&&c!=='ـ')out+=c;return out};
 function slots(s){
   let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
   const step=Math.imul(h^(h>>>16),0x85ebca6b)|1;
   return [0,1,2].map(i=>(h+Math.imul(i,step))&(bits-1));
 }
 function querySlots(q){
   const terms=q.trim().split(/\s+/).map(norm).filter(Boolean);
   if(!terms.length||terms.some(t=>t.length<3)||q.length>80)throw Error('query');
   const check=new Set();
   for(const t of terms){const n=Math.min(4,t.length);for(let i=0;i<=t.length-n;i++)for(const j of slots(t.slice(i,i+n)))check.add(j)}
   return [...check];
 }
 function search(index,q){const check=querySlots(q);return index.pages.flatMap((p,i)=>{
   const b=atob(p);if(b.length!==bits/8)throw Error('index');
   return check.every(j=>(b.charCodeAt(j>>>3)&(1<<(j&7)))!==0)?[i+1]:[];
 })}
 if(typeof module!=='undefined')module.exports={norm,slots,search};
 if(typeof document==='undefined')return;
 const panel=document.getElementById('pageSearch');if(!panel)return;
 const form=panel.querySelector('form'),input=form.querySelector('input'),status=panel.querySelector('[role=status]'),results=panel.querySelector('ul'),btn=form.querySelector('button');
 const slug=panel.dataset.slug,total=Number(panel.dataset.pages);let index=null;
 form.addEventListener('submit',async e=>{
   e.preventDefault();results.replaceChildren();status.textContent='';
   try{querySlots(input.value)}catch{status.textContent='ہر لفظ میں کم از کم تین اردو حروف درج کریں۔';return}
   const q=input.value;btn.disabled=true;status.textContent='تلاش جاری ہے…';
   try{
     if(!index){const r=await fetch('search/'+slug+'.json');if(!r.ok)throw Error('fetch');const j=await r.json();
     if(j.schema!==1||j.algorithm!=='urdu-page-grams-v1'||j.bits!==bits||j.slug!==slug||!Array.isArray(j.pages)||j.pages.length!==total)throw Error('index');index=j;}
     const hits=search(index,q);status.textContent=hits.length?'ممکنہ صفحات: '+hits.length:'کوئی ممکنہ صفحہ نہیں ملا۔ باب کی فہرست بھی دیکھیں۔';
     for(const page of hits){
       const li=document.createElement('li'),a=document.createElement('a');a.href='#p'+page;a.textContent='صفحہ '+page;
       a.addEventListener('click',()=>{panel.open=false});li.append(a);results.append(li);
     }
   }catch{index=null;status.textContent='تلاش دستیاب نہیں۔ رابطہ چیک کریں یا کتاب دوبارہ آف لائن محفوظ کریں۔'}
   finally{btn.disabled=false}
 });
})();
