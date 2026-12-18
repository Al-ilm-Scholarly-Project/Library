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
 assert.equal(await page.locator('#results .card img').count(),2);
 await page.waitForFunction(()=>[...document.querySelectorAll('#results img')].every(i=>i.complete&&i.naturalWidth>0));
 for(const slug of ['nawjawan','maulvi-bezariyat']){
  await page.goto(base+'books/'+slug+'.html#p1');await page.locator('#paper img').waitFor();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.locator('#next').click();await page.waitForURL('**#p2');await page.waitForFunction(()=>document.querySelector('#paper img')?.alt.endsWith('2'));
  await page.locator('a[href="#contents"]').first().click();await page.locator('#contents').waitFor({state:'visible'});
 }
 let latest=structuredClone(catalogue),writes=0,sha='abc';
 const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,x-github-api-version,content-type,accept','access-control-allow-methods':'GET,PUT,OPTIONS'};
 await context.route('https://api.github.com/repos/Al-ilm-Scholarly-Project/Library/contents/catalog.json*',async route=>{
  const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
  if(req.method()==='PUT'){const body=req.postDataJSON();assert.equal(body.sha,sha);latest=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));writes++;sha='def';return route.fulfill({json:{commit:{sha:'mock-commit'}},headers:cors})}
  return route.fulfill({json:{sha,content:Buffer.from(JSON.stringify(latest)).toString('base64')},headers:cors});
 });
 await page.goto(base+'admin/');await page.locator('#token').fill('mock-test-only');await page.locator('#connect').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Catalogue loaded'));
 await page.locator('[name=title]').fill('Test only');await page.locator('[name=slug]').fill('test-only');await page.locator('[name=body]').fill('Synthetic fixture never sent to GitHub.');await page.locator('#editor button[type=submit]').click();await page.locator('#publish').waitFor({state:'visible'});assert.equal(writes,0);
 page.once('dialog',d=>d.accept());await page.locator('#publish').click();try{await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published to GitHub'),null,{timeout:10000})}catch(e){console.error('CMS status:',await page.locator('#status').textContent(),'mock writes:',writes,'browser errors:',errs);throw e}assert.equal(writes,1);assert.equal(await page.locator('[name=title]').inputValue(),'');assert.deepEqual(latest.items.slice(0,catalogue.items.length),catalogue.items);
 await page.locator('#disconnect').click();assert.equal(await page.locator('#token').inputValue(),'');
 assert.deepEqual(errs,[]);console.log('Browser smoke: two covers, both RTL readers, CMS review + mocked publication, protected catalogue and logout passed.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
