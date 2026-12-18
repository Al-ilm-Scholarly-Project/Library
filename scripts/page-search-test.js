'use strict';
const assert=require('node:assert/strict'),s=require('../books/page-search.js');
const a=require('../books/search/nawjawan.json'),b=require('../books/search/maulvi-bezariyat.json');
assert.equal(a.pages.length,216);assert.equal(b.pages.length,126);
assert(s.search(a,'تعلیم').includes(51));assert(s.search(b,'قرآن').includes(21));assert(s.search(b,'کلیسائی').includes(48));assert(s.search(b,'محسن خان').includes(9));assert.throws(()=>s.search(a,'اب'));assert.deepEqual(s.search(b,'مائیکروسافٹ'),[]);
assert.equal(s.norm('قُرآن'),'قران');console.log('Urdu candidate page-index search (visually verified samples) passed.');
