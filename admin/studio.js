'use strict';
const $=id=>document.getElementById(id);
const api='https://api.github.com/repos/Al-ilm-Scholarly-Project/Library/contents/catalog.json';
let token='',base=null,sha='',draft=null,draftFile=null,busy=false;
const form=$('editor'),profileForm=$('profileEditor'),profileFields=['name','biography','education','research_interests','academic_interests','contributions','official_links','contact'],fields=['access','title','author','slug','kind','language','category','subtitle','edition','publication_year','description','body','source_url','series','series_order','transcript','youtube'];
const status=s=>{$('status').textContent=s};
const setBusy=b=>{busy=b;$('connect').disabled=b;$('disconnect').disabled=b||!token;$('publish').disabled=b||!token||!draft;$('profilePublish').disabled=b||!token||!base;$('existing').disabled=b;$('backup').disabled=b||!base||!token;$('withdraw').disabled=b||!base||!token||!$('existing').value||protectedBooks.has($('existing').value);for(const c of [...form.elements,...profileForm.elements])if(c.id!=='profilePublish')c.disabled=b};
const decode=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
function encodeBytes(b){let binary='';for(let i=0;i<b.length;i+=8192)binary+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(binary)}
const encode=s=>encodeBytes(new TextEncoder().encode(s));
async function request(method='GET',body){const r=await fetch(api+(method==='GET'?'?ref=main':''),{method,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(r.status===409||r.status===422?'Catalogue changed or GitHub rejected the update. Reconnect and review again.':'GitHub returned '+r.status+'. Check repository access and token permissions.');return r.json()}
async function load(){const r=await request();base=validateCatalogue(JSON.parse(decode(r.content)));sha=r.sha;const sel=$('existing');sel.replaceChildren(new Option('New publication',''));for(const p of base.items)if(!protectedBooks.has(p.slug))sel.add(new Option(p.title,p.slug));profileForm.reset();for(const k of profileFields)profileForm.elements[k].value=base.profile?.[k]||''}
$('connect').onclick=async()=>{if(busy)return;token=$('token').value.trim();$('token').value='';if(!token){status('Enter a restricted access token.');return}setBusy(true);try{await load();draft=null;$('review').hidden=true;status('Catalogue loaded. Publishing requires write access.')}catch(e){token='';base=null;sha='';draft=null;draftFile=null;status(e.message)}finally{setBusy(false)}};
$('disconnect').onclick=()=>{token='';base=null;sha='';draft=null;draftFile=null;$('token').value='';$('existing').replaceChildren(new Option('New publication',''));HTMLFormElement.prototype.reset.call(form);profileForm.reset();form.elements.slug.readOnly=false;$('review').hidden=true;status('Disconnected. Token and draft cleared.');setBusy(false)};
$('existing').onchange=()=>{const p=base?.items.find(x=>x.slug===$('existing').value);HTMLFormElement.prototype.reset.call(form);for(const k of fields)if(p?.[k])form.elements[k].value=p[k];form.elements.slug.readOnly=!!p;draft=null;$('review').hidden=true;setBusy(false)};
$('newDraft').onclick=()=>{$('existing').value='';$('existing').onchange()};
form.oninput=()=>{draft=null;draftFile=null;$('review').hidden=true;$('publish').disabled=true};
form.onsubmit=async e=>{e.preventDefault();if(busy)return;setBusy(true);try{const selected=$('existing').value;const prior=base?.items.find(x=>x.slug===selected);const p=prior?{...prior}:{access:'read'};for(const k of fields){const val=form.elements[k].value.trim();if(val)p[k]=k==='series_order'?Number(val):val;else delete p[k]}if(protectedBooks.has(p.slug))throw Error('This book is protected.');if(!selected&&base?.items.some(x=>x.slug===p.slug))throw Error('Slug already exists. Select the existing item or choose another slug.');p.published=prior?.published||new Date().toISOString().slice(0,10);p.updated=new Date().toISOString();if($('removeAttachment').checked){delete p.file;delete p.format;delete p.download}draftFile=$('attachment').files[0]||null;if(draftFile){const ext=attachmentType(p.kind,draftFile.name,draftFile.size);const bytes=attachmentBytes(ext,new Uint8Array(await draftFile.arrayBuffer()));const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);p.file='/media/'+p.slug+'-'+hash+ext;p.format=ext;delete p.source_url;delete p.youtube;}if(p.access==='download'&&p.file)p.download=p.file;else if(p.access==='read')delete p.download;draft=validateEntry(p);$('preview').textContent=[p.title,p.subtitle,p.author,p.kind+' · '+p.language+' · '+p.access,p.description,p.body,p.source_url,p.youtube,p.file,p.series,p.series_order,p.transcript].filter(Boolean).join('\n\n');$('review').hidden=false;status(token?'Review ready. Confirm publication when satisfied.':'Review ready. Connect to GitHub before publishing.');setBusy(false)}catch(e){draft=null;status(e.message);setBusy(false)}};
$('publish').onclick=async()=>{if(busy||!token||!draft||!base)return;if(!confirm('Publish this item publicly to Al Ilm?'))return;setBusy(true);try{const latest=await request();if(latest.sha!==sha)throw Error('Catalogue changed since review. Reconnect and review again.');const selected=$('existing').value;const items=base.items.slice();const n=items.findIndex(x=>x.slug===selected);if(n>=0)items[n]=draft;else items.push(draft);const next=validateCatalogue({...base,items});const r=draftFile?await publishWithFile(next,draft,draftFile):await request('PUT',{message:'Publish '+draft.slug+' via Al Ilm studio',content:encode(JSON.stringify(next,null,2)+'\n'),sha,branch:'main'});const id=r.commit?.sha||'';draft=null;draftFile=null;$('review').hidden=true;HTMLFormElement.prototype.reset.call(form);form.elements.slug.readOnly=false;try{await load();status('Published to GitHub '+id.slice(0,8)+'. Public deployment may take a few minutes.')}catch{base=null;sha='';status('Published to GitHub '+id.slice(0,8)+'. Reconnect to refresh the catalogue before further edits.')}}catch(e){status(e.message)}finally{setBusy(false)}};

profileForm.onsubmit=async e=>{e.preventDefault();if(busy||!token||!base)return;const profile={...(base.profile||{})};for(const k of profileFields){const v=profileForm.elements[k].value.trim();if(v)profile[k]=v;else delete profile[k]}if(!profile.name){status('A verified scholar name is required.');return}if(profile.official_links){try{for(const line of profile.official_links.split(/\r?\n/).filter(x=>x.trim())){const u=new URL(line.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error()}}catch{status('Official links must be valid HTTPS addresses.');return}}if(!confirm('Publish this profile publicly? Verify every detail first.'))return;setBusy(true);try{const latest=await request();if(latest.sha!==sha)throw Error('Catalogue changed. Reconnect and review again.');const r=await request('PUT',{message:'Update verified scholar profile',content:encode(JSON.stringify(validateCatalogue({...base,profile}),null,2)+'\n'),sha,branch:'main'});status('Profile committed '+(r.commit?.sha||'').slice(0,8)+'. Deployment pending.');draft=null;$('review').hidden=true;await load()}catch(e){status(e.message)}finally{setBusy(false)}};

const repoApi='https://api.github.com/repos/Al-ilm-Scholarly-Project/Library/';
async function gitRequest(path,method='GET',body){const r=await fetch(repoApi+path,{method,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('GitHub rejected the atomic publication ('+r.status+'). Reconnect and review. No catalogue commit was confirmed.');return r.json()}
async function publishWithFile(next,p,file){
 const ref=await gitRequest('git/ref/heads/main'),head=ref.object.sha;
 const live=await gitRequest('contents/catalog.json?ref='+head);
 if(live.sha!==sha)throw Error('Catalogue changed. Reconnect and review again.');
 const parent=await gitRequest('git/commits/'+head);
 const blob=await gitRequest('git/blobs','POST',{content:encodeBytes(new Uint8Array(await file.arrayBuffer())),encoding:'base64'});
 const tree=await gitRequest('git/trees','POST',{base_tree:parent.tree.sha,tree:[{path:p.file.slice(1),mode:'100644',type:'blob',sha:blob.sha},{path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'}]});
 const commit=await gitRequest('git/commits','POST',{message:'Publish '+p.slug+' and attached media',tree:tree.sha,parents:[head]});
 await gitRequest('git/refs/heads/main','PATCH',{sha:commit.sha,force:false});return {commit};
}


$('backup').onclick=()=>{
 if(!base||!token||busy)return;
 const link=document.createElement('a');
 const blob=new Blob([JSON.stringify(base,null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 link.href=url;link.download='alilm-catalog-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};



$('withdraw').onclick=async()=>{
 const slug=$('existing').value;if(busy||!token||!base||!slug||protectedBooks.has(slug))return;
 const item=base.items.find(p=>p.slug===slug);if(!item||!confirm('Withdraw “'+item.title+'” from the public catalogue? The repository history and previously downloaded copies will remain.'))return;
 setBusy(true);
 try{
  const latest=await request();if(latest.sha!==sha)throw Error('Catalogue changed. Reconnect and review again.');
  const next=validateCatalogue({...base,items:base.items.filter(p=>p.slug!==slug)});
  const r=await request('PUT',{message:'Withdraw '+slug+' via Al Ilm studio',content:encode(JSON.stringify(next,null,2)+'\n'),sha,branch:'main'});
  draft=null;draftFile=null;$('review').hidden=true;HTMLFormElement.prototype.reset.call(form);form.elements.slug.readOnly=false;
  try{await load();status('Withdrawn from catalogue '+(r.commit?.sha||'').slice(0,8)+'. Deployment pending.')}catch{base=null;sha='';status('Withdrawal committed. Reconnect to refresh.')}
 }catch(e){status(e.message)}finally{setBusy(false)}
};
