const assert=require('node:assert/strict'), fs=require('node:fs');
const {validateEntry,validateCatalogue}=require('../admin/schema.js');
const catalogue=JSON.parse(fs.readFileSync('catalog.json','utf8'));
validateCatalogue(catalogue);
const p={slug:'test-only',title:'آزمائش',kind:'article',language:'ur',access:'read',body:'Private test fixture, not published.'};
assert.equal(validateEntry(p),p);
assert.throws(()=>validateEntry({...p,source_url:'javascript:alert(1)'}));
assert.throws(()=>validateEntry({...p,source_url:'https://user:pass@example.com'}));
assert.throws(()=>validateEntry({...p,body:'',title:''}));
assert.throws(()=>validateCatalogue({...catalogue,items:[p]}));
assert.throws(()=>validateCatalogue({...catalogue,items:[...catalogue.items,catalogue.items[0]]}));
assert.doesNotThrow(()=>validateCatalogue({...catalogue,items:[...catalogue.items,p]}));
console.log('CMS validation: passed; existing catalogue and protected books preserved.');
const {citation}=require('../citations/citation.js');const refs=catalogue.items.map(p=>citation(p,'https://al-ilm-scholarly-project.github.io/Library/'));assert.equal(refs[0].author[0].literal,'محسن خان');assert.equal(refs[0].issued['date-parts'][0][0],2025);assert.equal(refs[1].issued,undefined);console.log('Citation export verified.');

const {attachmentType}=require('../admin/schema.js');assert.equal(attachmentType('book','test.PDF',1),'.pdf');assert.equal(attachmentType('audio','lecture.mp3',2048),'.mp3');assert.throws(()=>attachmentType('book','test.html',1));assert.throws(()=>attachmentType('video','lecture.mp4',9*1024*1024));console.log('Attachment type and size checks passed.');

assert.equal(citation({...p,published:'2026-12-18'},'https://example.org/').issued,undefined);assert.equal(citation({...p,publication_year:'2019'},'https://example.org/').issued['date-parts'][0][0],2019);console.log('Catalogue deposit dates are not confused with publication years.');
