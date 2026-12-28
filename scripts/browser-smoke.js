'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const root=process.cwd();
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const catalogue=JSON.parse(fs.readFileSync('catalog.json','utf8'));
const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost');let p=path.join(root,decodeURIComponent(u.pathname.replace(/^\/Library\//,'')));if(!p.startsWith(root+path.sep)&&p!==root)throw Error();if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)}catch{res.statusCode=404;res.end('Not found')}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/Library/';
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),args:['--no-sandbox']});
 try{
 const context=await browser.newContext({viewport:{width:360,height:800},serviceWorkers:'block'});
 await context.route('https://fonts.googleapis.com/**',r=>r.abort());await context.route('https://fonts.gstatic.com/**',r=>r.abort());
 const page=await context.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto(base+'#books');await page.locator('#results .card').first().waitFor();assert.equal(await page.locator('#results .card').count(),2);
 await page.locator('#query').fill('مَوْلَوِی بیزاریت');await page.waitForFunction(()=>document.querySelectorAll('#results .card').length===1);await page.locator('#query').fill('');
 await page.waitForFunction(()=>document.querySelectorAll('#results .card').length===2);
 const subject=await page.locator('#subject option').nth(1).getAttribute('value');await page.locator('#subject').selectOption(subject);await page.waitForFunction(()=>document.querySelectorAll('#results .card').length===1);await page.locator('#subject').selectOption('');
 assert.equal(await page.locator('#results .card img').count(),2);
 await page.waitForFunction(()=>[...document.querySelectorAll('#results img')].every(i=>i.complete&&i.naturalWidth>0));
 for(const slug of ['nawjawan','maulvi-bezariyat']){
  await page.goto(base+'books/'+slug+'.html#p1');await page.locator('#paper img').waitFor();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.locator('#next').focus();await page.keyboard.press('Enter');await page.waitForURL('**#p2');await page.waitForFunction(()=>document.querySelector('#paper img')?.alt.endsWith('2'));
  await page.locator('a[href="#contents"]').first().click();await page.locator('#contents').waitFor({state:'visible'});
 }
 let latest=structuredClone(catalogue),writes=0,sha='abc',pending=null,gitWrites=0;
 const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,x-github-api-version,content-type,accept','access-control-allow-methods':'GET,PUT,POST,PATCH,OPTIONS'};
 await context.route('https://api.github.com/repos/Al-ilm-Scholarly-Project/Library/contents/catalog.json*',async route=>{
  const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(req.method()==='PUT'){const body=req.postDataJSON();assert.equal(body.sha,sha);latest=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));writes++;sha='change-'+writes;return route.fulfill({json:{commit:{sha:'mock-commit'}},headers:cors})}
  return route.fulfill({json:{sha,content:Buffer.from(JSON.stringify(latest)).toString('base64')},headers:cors});
 });
 await context.route('https://api.github.com/repos/Al-ilm-Scholarly-Project/Library/git/**',async route=>{
  const req=route.request(),endpoint=new URL(req.url()).pathname.split('/git/')[1];
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(endpoint==='ref/heads/main')return route.fulfill({json:{object:{sha:'mock-head'}},headers:cors});
  if(endpoint==='commits/mock-head')return route.fulfill({json:{tree:{sha:'mock-tree'}},headers:cors});
  if(endpoint==='blobs'){assert.equal(req.postDataJSON().encoding,'base64');return route.fulfill({json:{sha:'mock-blob'},headers:cors})}
  if(endpoint==='trees'){const entries=req.postDataJSON().tree;assert.equal(entries[0].sha,'mock-blob');pending=JSON.parse(entries.find(f=>f.path==='catalog.json').content);return route.fulfill({json:{sha:'mock-new-tree'},headers:cors})}
  if(endpoint==='commits')return route.fulfill({json:{sha:'mock-file-commit'},headers:cors});
  if(endpoint==='refs/heads/main'){assert.equal(req.postDataJSON().force,false);assert.ok(pending);latest=pending;sha='file-change';gitWrites++;return route.fulfill({json:{object:{sha:'mock-file-commit'}},headers:cors})}
  return route.fulfill({status:400,headers:cors});
 });
 await context.route(base+'catalog.json',r=>r.fulfill({json:latest}));
 const publicPage=await context.newPage();await publicPage.goto(base+'#articles');await publicPage.locator('#refreshCatalogue').waitFor();
 await page.goto(base+'admin/');await page.locator('#token').fill('mock-test-only');await page.locator('#connect').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Catalogue loaded'));
 await page.locator('[name=title]').fill('Test only');await page.locator('[name=slug]').fill('test-only');await page.locator('[name=body]').fill('Synthetic fixture never sent to GitHub.');await page.locator('#editor button[type=submit]').click();await page.locator('#publish').waitFor({state:'visible'});assert.equal(writes,0);
 page.once('dialog',d=>d.accept());await page.locator('#publish').click();try{await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published to GitHub'),null,{timeout:10000})}catch(e){console.error('CMS status:',await page.locator('#status').textContent(),'mock writes:',writes,'browser errors:',errs);throw e}assert.equal(writes,1);assert.equal(await page.locator('[name=title]').inputValue(),'');assert.deepEqual(latest.items.slice(0,catalogue.items.length),catalogue.items);
 await publicPage.locator('#refreshCatalogue').click();await publicPage.getByText('Test only',{exact:true}).first().waitFor();
 assert.equal(await publicPage.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.locator('[name=title]').fill('Fixture PDF');await page.locator('[name=slug]').fill('fixture-pdf');
 await page.locator('[name=kind]').selectOption('research');await page.locator('[name=access]').selectOption('download');
 await page.locator('#attachment').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic fixture')});
 await page.locator('#editor button[type=submit]').click();await page.locator('#publish').waitFor({state:'visible'});assert.equal(gitWrites,0);
 page.once('dialog',d=>d.accept());await page.locator('#publish').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published to GitHub'));
 assert.equal(gitWrites,1);assert.equal(latest.items.find(p=>p.slug==='fixture-pdf').access,'download');assert.equal(latest.items.find(p=>p.slug==='fixture-pdf').file,latest.items.find(p=>p.slug==='fixture-pdf').download);
 await page.locator('#profileEditor [name=name]').fill('Synthetic scholar QA');page.once('dialog',d=>d.accept());await page.locator('#profilePublish').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Profile committed'));assert.equal(latest.profile.name,'Synthetic scholar QA');assert.equal(writes,2);
 const backupPromise=page.waitForEvent('download');await page.locator('#backup').click();const backup=await backupPromise;assert.match(backup.suggestedFilename(),/^alilm-catalog-backup-/);await backup.cancel();
 await page.locator('#disconnect').click();assert.equal(await page.locator('#token').inputValue(),'');
 assert.deepEqual(errs,[]);console.log('Browser smoke: both RTL readers, normalized search, subject filtering, CMS publication, backup and logout passed.');
 await context.close();
 const offline=await browser.newContext({viewport:{width:360,height:800},serviceWorkers:'allow'});
 const reader=await offline.newPage();
 for(const slug of ['nawjawan','maulvi-bezariyat']){
  await reader.goto(base+'books/'+slug+'.html#p1');await reader.locator('#paper img').waitFor();
  reader.once('dialog',d=>d.accept());await reader.locator('#offlineBook').click();
  await reader.waitForFunction(()=>document.querySelector('#offlineBook').textContent.includes('ہٹائیں'),null,{timeout:90000});
  assert.equal(await reader.evaluate(async slug=>(await (await caches.open('alilm-book-v1-'+slug)).keys()).length,slug),(slug==='nawjawan'?216:126)+6);
  await offline.setOffline(true);
  await reader.reload();await reader.locator('#paper img').waitFor();
  await reader.locator('#next').click();await reader.waitForFunction(()=>document.querySelector('#paper img')?.alt.endsWith('2'));
  await reader.locator('#pageSearch summary').click();
  await reader.locator('#pageSearch input').fill(slug==='nawjawan'?'تعلیم':'کلیسائی');
  await reader.locator('#pageSearch button').click();
  await reader.locator('#pageSearch a[href="#p'+(slug==='nawjawan'?51:48)+'"]').waitFor();
  await reader.locator('#pageSearch a[href="#p'+(slug==='nawjawan'?51:48)+'"]').click();
  await reader.waitForFunction(n=>document.querySelector('#paper img')?.alt.endsWith(String(n)),slug==='nawjawan'?51:48);
  reader.once('dialog',d=>d.accept());await reader.locator('#offlineBook').click();await reader.waitForFunction(()=>document.querySelector('#offlineBook').textContent.includes('محفوظ کریں'));
  await offline.setOffline(false);
 }
 await offline.close();console.log('Full offline save, offline reload, page navigation and removal passed on both books.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});


