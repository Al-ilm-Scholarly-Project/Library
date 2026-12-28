'use strict';
const $ = id => document.getElementById(id);
const root = document.documentElement;
const labels = {
 en:'Home|Books|Writings|Audio|Videos|About Al Ilm|Saved|News|All|Books and Manuscripts|Search all publications|All languages|All subjects|Newest first|Title A–Z|Oldest first|Show more|No publications yet.|No matching publications.|Your saved list is empty.|Biography awaiting publication.|Save|Saved ✓|Continue reading|Share|Copy link|Download|Purchase|Read|Listen|Back to library|Explore the library|Android preview|Dark mode|Light mode|Sepia|Find in text|Bookmark|Bookmarks|Related publications|You are offline. Showing the last available catalogue.|Unable to load the catalogue. Retrying…|Al Ilm is a scholarly endeavour and an inclusive intellectual space for exploring Islamic knowledge and contemporary thought through study, research, books, writings and lectures.|Announcements and events|Privacy|Save offline|Available offline|Remove offline copy|This item is unavailable offline.|Search results|Watch|Contents|Transcript|Preview|Close|Next|Link copied|Try again|Recently published',
 ur:'صفحۂ اول|کتابیں|تحریریں|آڈیو|ویڈیوز|العلم کا تعارف|محفوظ|خبریں|تمام|کتابیں اور مخطوطات|تمام اشاعتوں میں تلاش کریں|تمام زبانیں|تمام موضوعات|جدید ترین|بلحاظ عنوان|قدیم ترین|مزید دکھائیں|ابھی کوئی اشاعت دستیاب نہیں۔|کوئی نتیجہ نہیں ملا۔|ابھی کچھ محفوظ نہیں کیا گیا۔|تعارف ابھی شائع نہیں ہوا۔|محفوظ کریں|محفوظ ✓|مطالعہ جاری رکھیں|شیئر کریں|ربط نقل کریں|ڈاؤن لوڈ|خریدیں|پڑھیں|سنیں|کتب خانے میں واپس|کتب خانہ دیکھیں|اینڈرائڈ ایپ|تاریک|روشن|خاکی|متن میں تلاش|نشان لگائیں|نشانات|متعلقہ اشاعتیں|آپ آف لائن ہیں۔ آخری دستیاب فہرست دکھائی جا رہی ہے۔|فہرست دستیاب نہیں۔ دوبارہ کوشش جاری ہے۔|العلم ایک علمی و تحقیقی کاوش اور فکری پلیٹ فارم ہے، جہاں اسلامی علوم کے ساتھ عصری افکار، علمی مباحث اور جدید مسائل کا مطالعہ کتابوں، تحریروں اور دروس کے ذریعے کیا جا سکتا ہے۔|اعلانات اور تقریبات|رازداری|آف لائن محفوظ کریں|آف لائن دستیاب|آف لائن نقل ہٹائیں|یہ اشاعت آف لائن دستیاب نہیں۔|نتائجِ تلاش|دیکھیں|فہرستِ مضامین|تحریری متن|اقتباس|بند کریں|اگلا|ربط نقل ہو گیا|دوبارہ کوشش کریں|تازہ اشاعتیں',
 ar:'الرئيسية|الكتب|المقالات|الصوتيات|المرئيات|عن العلم|المحفوظات|الأخبار|الكل|الكتب والمخطوطات|البحث في جميع المنشورات|كل اللغات|كل الموضوعات|الأحدث|حسب العنوان|الأقدم|عرض المزيد|لا توجد منشورات بعد.|لا توجد نتائج.|لا توجد محفوظات.|لم تنشر السيرة بعد.|حفظ|محفوظ ✓|متابعة القراءة|مشاركة|نسخ الرابط|تنزيل|شراء|قراءة|استماع|العودة إلى المكتبة|تصفح المكتبة|تطبيق أندرويد|داكن|فاتح|بني|البحث في النص|إضافة علامة|العلامات|منشورات ذات صلة|أنت غير متصل. نعرض آخر فهرس متاح.|تعذر تحميل الفهرس. نعيد المحاولة…|العلم مبادرة علمية ومنصة فكرية لاستكشاف المعرفة الإسلامية والفكر المعاصر عبر الكتب والكتابات والمحاضرات.|الإعلانات والفعاليات|الخصوصية|حفظ دون اتصال|متاح دون اتصال|إزالة النسخة المحلية|غير متاح دون اتصال.|نتائج البحث|مشاهدة|المحتويات|النص|معاينة|إغلاق|التالي|تم نسخ الرابط|حاول مرة أخرى|أحدث المنشورات'
};
const groups={books:['book','manuscript'],articles:['article','essay','review','research','reflection'],audio:['audio'],video:['video'],news:['announcement','event','forthcoming']};
const tabs=['home','books','articles','audio','video','about','saved','news','all'];
const pref=(k,d='')=>{try{return localStorage.getItem('alilm.'+k)??d}catch{return d}};
function save(k,v){try{localStorage.setItem('alilm.'+k,v)}catch{}}
function list(k){try{return JSON.parse(pref(k,'[]'))}catch{return []}}
const saved=new Set(list('saved'));
let language=Object.hasOwn(labels,pref('locale'))?pref('locale'):'en';
let t=labels[language].split('|'), data,raw='',limit=18,view=0,refreshing=false;
const extra={en:['Refresh catalogue','Catalogue up to date','Refreshing…','Scanned page','Media unavailable. Check your connection or offline copy.'],ur:['فہرست تازہ کریں','فہرست تازہ ہے','تازہ ہو رہی ہے…','اسکین شدہ صفحہ','میڈیا دستیاب نہیں۔ انٹرنیٹ یا آف لائن نقل چیک کریں۔'],ar:['تحديث الفهرس','الفهرس محدّث','جارٍ التحديث…','صفحة ممسوحة','الوسائط غير متاحة. تحقق من الاتصال أو النسخة المحلية.']};
function node(parent,tag,text,cls){
 const e=document.createElement(tag);
 if(text!==undefined)e.textContent=text;
 if(cls)e.className=cls;
 parent.append(e);return e;
}
function button(parent,label,action){const b=node(parent,'button',label);b.type='button';b.onclick=action;return b}
function link(parent,label,href){const a=node(parent,'a',label);a.href=href;return a}
function local(path){
 if(!path)return '';
 const url=new URL(path.replace(/^\//,''),document.baseURI);
 if(url.origin!==location.origin||!url.pathname.startsWith(new URL('./',document.baseURI).pathname))throw Error('Invalid resource');
 return url.href;
}
function normalized(s){return s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ]/gu,'').replace(/[يى]/g,'ی').replace(/ك/g,'ک')}
function theme(name){
 root.dataset.theme=name;save('theme',name);
 $('themeToggle').textContent=name==='light'?t[33]:name==='dark'?t[35]:t[34];
}
$('themeToggle').onclick=()=>theme(({light:'dark',dark:'sepia',sepia:'light'})[root.dataset.theme]||'light');
function closeMenu(){ $('navLinks').classList.remove('open'); $('menuToggle').setAttribute('aria-expanded','false'); $('menuToggle').textContent='☰'; $('menuToggle').setAttribute('aria-label','Open navigation'); }
$('menuToggle').onclick=()=>{const open=$('navLinks').classList.toggle('open');$('menuToggle').setAttribute('aria-expanded',String(open));$('menuToggle').textContent=open?'×':'☰';$('menuToggle').setAttribute('aria-label',open?'Close navigation':'Open navigation')};
$('navLinks').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('navLinks').classList.contains('open')){$('menuToggle').focus();closeMenu()}});

function translate(){
 t=labels[language].split('|');root.lang=language;root.dir=language==='en'?'ltr':'rtl';
 $('locale').value=language;theme(pref('theme','light'));
 for(const a of document.querySelectorAll('#navLinks a'))a.textContent=t[tabs.indexOf(a.hash.slice(1))];
 document.querySelector('.subtitle').textContent=t[42];
 document.querySelector('.eyebrow').textContent=[t[1],t[2],t[3]].join(' · ');
 document.querySelector('.btn-primary').textContent=t[31];
 document.querySelector('.btn-outline[download]').textContent=t[32];
 const writingsAction=document.querySelector('.writings-action');if(writingsAction)writingsAction.textContent=t[2];
 document.querySelectorAll('footer .footer-nav a').forEach((a,i)=>a.textContent=[t[43],t[44],t[32]+' · APK'][i]);
 $('query').placeholder=t[10];$('query').setAttribute('aria-label',t[10]);$('language').options[0].text=t[11];
 Array.from($('sort').options).forEach((o,i)=>o.text=t[13+i]);
 $('more').textContent=t[16];$('refreshCatalogue').textContent=extra[language][0];subjects();
}
function subjects(){
 const old=$('subject').value;
 $('subject').replaceChildren(new Option(t[12],''));
 for(const c of new Set((data?.items||[]).map(p=>p.category).filter(Boolean)))$('subject').add(new Option(c,c));
 $('subject').value=old;$('subject').selectedIndex=Math.max(0,$('subject').selectedIndex);
}
$('locale').onchange=()=>{language=$('locale').value;save('locale',language);translate();render()};
function saveButton(parent,p){
 const b=button(parent,'',()=>{
 if(saved.has(p.slug))saved.delete(p.slug);else saved.add(p.slug);
 save('saved',JSON.stringify([...saved]));update();if(location.hash==='#saved')render();
 });
 function update(){const on=saved.has(p.slug);b.textContent=on?t[22]:t[21];b.setAttribute('aria-pressed',on)}
 update();
}
function bookmarkKey(p){return 'marks.'+p.slug}
function play(p,box){
 const audio=p.kind==='audio',holder=audio?$('player'):box;
 if(audio){holder.querySelector('audio')?.pause();holder.hidden=false;holder.replaceChildren();node(holder,'strong',p.title)}
 const player=node(holder,p.kind);player.controls=true;player.preload='metadata';player.setAttribute('aria-label',p.title);player.src=local(p.file);
 const mediaStatus=node(holder,'p','');mediaStatus.setAttribute('role','status');player.onerror=()=>{mediaStatus.textContent=extra[language][4]};
 if(p.captions){const track=node(player,'track');track.kind='subtitles';track.src=local(p.captions);track.srclang=p.language;track.default=true}
 const key='time.'+p.slug;
 player.onloadedmetadata=()=>{if(Number.isFinite(player.duration))player.currentTime=Math.max(0,Math.min(+pref(key,0)||0,Math.max(0,player.duration-1)))};
 player.onended=()=>save(key,'0');
 player.ontimeupdate=()=>save(key,Math.floor(player.currentTime));
 const speed=node(holder,'select');speed.setAttribute('aria-label','Playback speed');
 for(const n of [.75,1,1.25,1.5,2])speed.add(new Option(n+'×',n,false,n===1));
 speed.onchange=()=>player.playbackRate=+speed.value;
 if(audio){
 const series=data.items.filter(x=>x.kind==='audio'&&x.file&&x.series&&x.series===p.series&&['read','download'].includes(x.access)).sort((a,b)=>a.series_order-b.series_order);
 const next=series[series.indexOf(p)+1];
 if(next&&series.includes(p))button(holder,t[55],()=>play(next,box));
 button(holder,t[54],()=>{player.pause();holder.replaceChildren();holder.hidden=true});
 player.play().catch(()=>{});
 }
}
async function offlineButton(parent,p){
 const paths=[p.reader,p.file,p.captions,p.cover,p.download].filter(Boolean).map(local);
 if(!paths.length||!('caches'in window)||p.access!=='download')return;
 const cache=await caches.open('alilm-content-v2').catch(()=>null);if(!cache)return;
 const key='offline.'+p.slug;
 const b=button(parent,'',async()=>{
 b.disabled=true;
 try{
 if(pref(key)===(p.updated||'1')){if(!confirm(t[47]+'?'))return;for(const path of paths)await cache.delete(path);save(key,'')}
 else{await cache.addAll(paths);save(key,p.updated||'1');saved.add(p.slug);save('saved',JSON.stringify([...saved]));parent.querySelector('[aria-pressed]')?.setAttribute('aria-pressed','true');const s=parent.querySelector('[aria-pressed]');if(s)s.textContent=t[22]}
 update();
 }catch{b.textContent=t[57]}finally{b.disabled=false}
 });
 function update(){b.textContent=pref(key)===(p.updated||'1')?t[47]:t[45]}
 if(pref(key)===(p.updated||'1')&&!(await Promise.all(paths.map(path=>cache.match(path)))).every(Boolean))save(key,'');
 update();
}
function reader(box,p,html){
 const tools=node(box,'div',undefined,'controls sticky');
 const text=node(box,'div',undefined,'text');text.lang=p.language;text.dir='auto';
 const doc=new DOMParser().parseFromString(html,'text/html');
 const allowed='P H1 H2 H3 H4 H5 H6 DIV SPAN B STRONG I EM U BLOCKQUOTE SUP SUB OL UL LI A TABLE THEAD TBODY TR TH TD HR BR CODE PRE DL DT DD SECTION ASIDE'.split(' ');
 for(const e of [...doc.body.querySelectorAll('*')]){
 if(!allowed.includes(e.tagName)||e.namespaceURI!=='http://www.w3.org/1999/xhtml'){e.remove();continue}
 for(const a of [...e.attributes])if(!['dir','lang','colspan','rowspan'].includes(a.name)&&!(a.name==='href'&&/^(https?:|mailto:|#)/i.test(a.value))&&a.name!=='id')e.removeAttribute(a.name);
 if(e.id)e.id='publication-'+e.id;
 if(e.tagName==='A'&&e.hash&&e.getAttribute('href')?.startsWith('#'))e.onclick=ev=>{ev.preventDefault();document.getElementById('publication-'+e.hash.slice(1))?.scrollIntoView()};
 }
 text.replaceChildren(...doc.body.childNodes);
 let size=+pref('font',20);const font=n=>{size=Math.min(36,Math.max(16,n));text.style.fontSize=size+'px';save('font',size)};
 font(size);button(tools,'A−',()=>font(size-2));button(tools,'A+',()=>font(size+2));
 const progress=node(tools,'progress');progress.max=100;progress.setAttribute('aria-label','Reading progress');
 const pos=()=>Math.min(100,Math.max(0,Math.round((150-text.getBoundingClientRect().top)*100/Math.max(1,text.offsetHeight-innerHeight+180))));
 const seek=n=>window.scrollTo(0,scrollY+text.getBoundingClientRect().top-150+n*Math.max(1,text.offsetHeight-innerHeight+180)/100);
 const marks=list(bookmarkKey(p)),select=node(tools,'select');select.setAttribute('aria-label',t[38]);select.add(new Option(t[38],''));
 marks.forEach(n=>select.add(new Option(n+'%',n)));select.onchange=()=>{if(select.value!=='')seek(+select.value)};
 button(tools,t[37],()=>{const n=pos();if(!marks.includes(n)){marks.push(n);select.add(new Option(n+'%',n));save(bookmarkKey(p),JSON.stringify(marks))}select.value=n});
 const search=node(tools,'input');search.type='search';search.placeholder=t[36];search.setAttribute('aria-label',t[36]);
 let matched=[],i=0;
 search.oninput=()=>{matched=[...text.querySelectorAll('p,h1,h2,h3,li,td')].filter(e=>search.value&&normalized(e.textContent).includes(normalized(search.value)));i=0;find()};
 function find(){text.querySelectorAll('.hit').forEach(e=>e.classList.remove('hit'));if(matched.length){const hit=matched[i++%matched.length];hit.classList.add('hit');hit.scrollIntoView({block:'center'})}}
 button(tools,t[55],find);
 const key='pos.'+p.slug,previous=+pref(key,0);
 if(previous)button(tools,t[23]+' '+previous+'%',()=>seek(previous));
 save('last',p.slug);progress.value=previous;
 window.onscroll=()=>{if(text.getBoundingClientRect().top<160){progress.value=pos();save(key,progress.value)}};
}
async function detail(p,token){
 const box=$('reading');box.hidden=false;box.dir='auto';box.lang=p.language;
 $('heading').textContent=p.title;document.title=p.title+' · Al Ilm';
 link(box,t[30],'#books');
 if(p.cover){const img=node(box,'img',undefined,'cover');img.src=local(p.cover);img.alt=''}
 for(const value of [p.subtitle,[p.author,p.edition,p.publication_details,p.category].filter(Boolean).join(' · '),p.description])if(value)node(box,'p',value);
 const isArticle=['article','essay','review','research','reflection'].includes(p.kind);
 const controls=node(box,'div',undefined,'controls');if(!isArticle)saveButton(controls,p);
 const shareArticle=async b=>{try{if(navigator.share)await navigator.share({title:p.title,url:location.href});else{await navigator.clipboard.writeText(location.href);b.textContent=t[56]}}catch(err){if(err.name!=='AbortError')prompt(t[25],location.href)}};
 if(!isArticle)button(controls,t[24],e=>shareArticle(e.currentTarget));
 if(p.purchase&&/^https?:\/\//.test(p.purchase))link(controls,t[27],p.purchase);
 for(const [k,n] of [['contents',51],['preview',53]])if(p[k]){const d=node(box,'details');node(d,'summary',t[n]);node(d,'p',p[k])}
 if(['read','download'].includes(p.access)){
 if(p.access==='download'&&p.download)link(controls,t[26],local(p.download)).download='';
 offlineButton(controls,p);
 if(p.file&&p.kind==='audio')button(controls,t[29],()=>play(p,box));
 else if(p.file&&p.kind==='video')play(p,box);
 else if(/^[\w-]{11}$/.test(p.youtube||''))link(controls,t[50]+' · YouTube','https://www.youtube.com/watch?v='+p.youtube);
 else if(p.format==='.pdf'&&p.file){const frame=node(box,'iframe');frame.title=p.title;frame.src=local(p.file);link(box,'PDF ↗',local(p.file))}
 else if(p.reader){
 try{const r=await fetch(local(p.reader));if(!r.ok)throw Error();const doc=await r.json();if(token!==view)return;reader(box,p,doc.html)}
 catch{if(token===view)node(box,'p',t[48])}
 }
 if(p.body){const body=node(box,'div',undefined,'text');body.dir='auto';body.lang=p.language;for(const paragraph of p.body.split(/\n\s*\n/))if(paragraph.trim())node(body,'p',paragraph);}
 if(p.source_url){try{const u=new URL(p.source_url);if(u.protocol==='https:'&&!u.username&&!u.password){const a=link(controls,({en:'Open publication or media',ur:'اشاعت یا میڈیا کھولیں',ar:'افتح المنشور أو الوسائط'})[language],u.href);a.target='_blank';a.rel='noopener noreferrer'}}catch{}}
 if(p.transcript){const d=node(box,'details');node(d,'summary',t[52]);node(d,'p',p.transcript)}
 }
 const related=data.items.filter(x=>x.slug!==p.slug&&(p.series?x.series===p.series:p.category?x.category===p.category:x.kind===p.kind)).sort((a,b)=>a.series_order-b.series_order);
 if(related.length){node(box,'h3',p.series||t[39]);for(const x of related.slice(0,p.series?100:5))link(node(box,'p'),x.title,'#p/'+x.slug)}
 if(isArticle){const share=node(box,'div',undefined,'article-share');node(share,'h3',({en:'Share this article',ur:'اس مضمون کو شیئر کریں',ar:'شارك هذا المقال'})[language]);const row=node(share,'div',undefined,'controls');button(row,t[24],e=>shareArticle(e.currentTarget));const url=location.href;for(const [label,href] of [['WhatsApp','https://wa.me/?text='+encodeURIComponent(p.title+' '+url)],['Facebook','https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url)],['X','https://twitter.com/intent/tweet?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(p.title)]]){const a=link(row,label,href);a.target='_blank';a.rel='noopener noreferrer'}}
}
function renderLatestWritings(show){
 const target=$('latest-writing-results'),section=$('latest-writings');if(!target||!data)return;section.hidden=!show;target.replaceChildren();if(!show)return;
 const articles=data.items.filter(p=>['article','essay','review','research','reflection'].includes(p.kind)&&['read','download'].includes(p.access)).sort((a,b)=>String(b.published||'').localeCompare(String(a.published||''))).slice(0,3);
 for(const p of articles){const card=node(target,'article',undefined,'card writing-card');card.dir='auto';card.lang=p.language;node(card,'small',[p.author,p.published?new Date(p.published).toLocaleDateString(language):''].filter(Boolean).join(' · '));link(node(card,'h3'),p.title,'#p/'+p.slug);if(p.subtitle||p.description)node(card,'p',p.subtitle||p.description);const actions=node(card,'div',undefined,'controls');link(actions,({en:'Read article',ur:'مضمون پڑھیں',ar:'اقرأ المقال'})[language],'#p/'+p.slug)}
}
function render(){
 if(!data)return;
 view++;window.onscroll=null;document.title='Al Ilm · العلم';
 const hash=location.hash.slice(1),page=!hash||hash==='home'?'all':tabs.includes(hash)?hash:'books';
 renderLatestWritings(page==='all');
 const term=normalized($('query').value.trim()),lang=$('language').value,subject=$('subject').value;
 for(const id of ['results','profile','reading','sections','resume'])$(id).replaceChildren();
 $('status').textContent='';$('reading').hidden=true;$('more').hidden=true;$('resume').hidden=true;
 $('filters').hidden=page==='about'||hash.startsWith('p/');
 $('home').hidden=hash.startsWith('p/');
 if(hash.startsWith('p/')){const p=data.items.find(x=>x.slug===hash.slice(2));if(p?.web){location.replace(local(p.web));return}if(p)detail(p,view);else{$('heading').textContent=t[17]}return}
 $('heading').textContent=term?t[49]:page==='books'?t[9]:t[tabs.indexOf(page)];
 if(page==='about'){
 const p=data.profile;const box=$('profile');
 if(!p){box.textContent=t[20];return}
 for(const k of ['name','biography','education','academic_interests','contributions','research_interests'])if(p[k])node(box,k==='name'?'h3':'p',p[k]);
 if(p.contact)link(node(box,'p'),p.contact,'mailto:'+p.contact);
 for(const a of (p.official_links||'').split(/\r?\n/))if(a.startsWith('https://')){const target=new URL(a);const label=({'www.instagram.com':'Instagram','www.facebook.com':'Facebook','x.com':'X'})[target.hostname]||a;const profileLink=link(node(box,'p'),label,a);profileLink.target='_blank';profileLink.rel='noopener noreferrer'}
 return;
 }
 for(const k of ['books','articles','audio','video','news','all','saved']){
 const a=link($('sections'),t[tabs.indexOf(k)],'#'+k);if(k===page)a.setAttribute('aria-current','page');
 }
 const last=data.items.find(p=>p.slug===pref('last'));
 if(last&&!term){$('resume').hidden=false;node($('resume'),'span',t[23]);const scanned=last.web&&last.pages;let n=0;try{n=Number(localStorage.getItem('ilm.'+last.slug))||1}catch{};link($('resume'),last.title+' · '+(scanned?extra[language][3]+' '+n:pref('pos.'+last.slug,'0')+'%'),scanned?local(last.web)+'#p'+n:'#p/'+last.slug)}
 let items=data.items.filter(p=>{
 if(lang&&p.language!==lang||subject&&subject!==p.category)return false;
 if(page==='saved'&&!saved.has(p.slug))return false;
 if(hash==='urdu'&&p.language!=='ur')return false;
 if(term)return normalized([p.title,p.subtitle,p.author,p.description,p.category,p.series,p.preview,p.body,...(p.toc||[]).map(row=>row[1])].join(' ')).includes(term);
 return page==='saved'||page==='all'||hash==='urdu'||groups[page]?.includes(p.kind);
 });
 const sort=$('sort').value;
 items.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,language):sort==='old'?String(a.published).localeCompare(b.published):Number(!!b.featured)-Number(!!a.featured)||String(b.published).localeCompare(a.published));
 if(!items.length)$('status').textContent=term||subject||lang?t[18]:page==='saved'?t[19]:t[17];
 for(const p of items.slice(0,limit)){
 const card=node($('results'),'article',undefined,'card');card.dir='auto';card.lang=p.language;
 const dest=p.web?local(p.web):'#p/'+p.slug;
 if(p.cover){const img=node(link(card,'',dest),'img');img.alt=p.title;img.src=local(p.cover);img.loading='lazy'}
 node(card,'small',[p.category,p.series,p.published?new Date(p.published).toLocaleDateString(language):''].filter(Boolean).join(' · '));
 link(node(card,'h3'),p.title,dest);if(p.web&&p.subtitle)node(card,'p',p.subtitle);node(card,'p',p.author||p.subtitle||'');
 const tools=node(card,'div',undefined,'controls');if(p.web){link(tools,({ur:'مطالعہ کریں',en:'Read online',ar:'اقرأ الآن'})[language],dest);if(p.toc?.length)link(tools,({ur:'فہرست',en:'Contents',ar:'الفهرس'})[language],dest+'#contents')}if(!['article','essay','review','research','reflection'].includes(p.kind))saveButton(tools,p);
 if(p.kind==='audio'&&p.file&&['download','read'].includes(p.access))button(tools,t[29],()=>play(p,card));
 }
 $('more').hidden=items.length<=limit;
}
function navigate(){
 closeMenu();
 $('query').value='';$('language').value='';$('subject').value='';limit=18;render();
 if(location.hash&&location.hash!=='#home')$('library').scrollIntoView();else window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
$('filters').onsubmit=e=>{e.preventDefault();render()};
$('filters').oninput=()=>{limit=18;render()};$('more').onclick=()=>{limit+=18;render()};
function validatePublic(c){
 if(c?.schema!==1||!Array.isArray(c.items))throw Error('Invalid catalogue');
 const ids=new Set();
 for(const p of c.items){
  if(!p||typeof p.title!=='string'||!p.title.trim()||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug||'')||ids.has(p.slug)||!['read','download'].includes(p.access))throw Error('Invalid publication');
  ids.add(p.slug);for(const key of ['cover','reader','file','download','web','captions','url'])if(p[key])local(p[key]);
  if(p.toc&&(!Array.isArray(p.toc)||p.toc.some(row=>!Array.isArray(row)||!Number.isInteger(row[0])||row[0]<1||row[0]>p.pages||typeof row[1]!=='string')))throw Error('Invalid contents');
 }
 return c;
}
async function refresh(manual=false){
 if(refreshing)return;refreshing=true;$('refreshCatalogue').disabled=true;if(manual===true)$('connection').textContent=extra[language][2];
 try{
 const r=await fetch('catalog.json',{cache:'no-store',signal:typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined});if(!r.ok)throw Error();
 const next=await r.text();const json=validatePublic(JSON.parse(next));
 const offline=r.headers.get('X-AlIlm-Offline')==='1'||!navigator.onLine;
 $('connection').textContent=offline?t[40]:extra[language][1];if(raw===next)return;
 const first=!data;
 const current=location.hash.slice(3);
 const prior=data?.items.find(p=>p.slug===current);
 data=json;raw=next;subjects();
 if(first)navigate();
 else if(!location.hash.startsWith('#p/')||!prior||JSON.stringify(prior)!==JSON.stringify(data.items.find(p=>p.slug===current)))render();
 if('caches'in window){const cache=await caches.open('alilm-content-v2');const permitted=new Set(data.items.filter(p=>p.access==='download').flatMap(p=>[p.reader,p.file,p.captions,p.cover,p.download]).filter(Boolean).map(local));for(const entry of await cache.keys())if(!permitted.has(entry.url))await cache.delete(entry)}
 }catch{$('connection').textContent=data?t[40]:t[41]}finally{refreshing=false;$('refreshCatalogue').disabled=false}
}
$('refreshCatalogue').onclick=()=>refresh(true);
translate();refresh();setInterval(()=>{if(!document.hidden)refresh()},30000);
window.addEventListener('online',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./worker.js').catch(()=>{});


const siteCopy=$('copy-site-link');if(siteCopy)siteCopy.onclick=async()=>{const url='https://al-ilm-scholarly-project.github.io/Library/';try{await navigator.clipboard.writeText(url);$('site-share-status').textContent=t[56]}catch{prompt(t[25],url)}};
