'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const search=require('../assets/js/property-search.js');
const base={category:'plots',status:'available',transaction:'sale',caption:{en:'Property in Pattoki',ur:'پتوکی میں پراپرٹی'},location:{city:'Pattoki'},pricePkr:2500000,landArea:5,landUnit:'marla',updated:'2026-12-11'};
const rows=[{...base,id:'001'},{...base,id:'PUMP-001',category:'petrol-pumps'},{...base,id:'PUMP-002',status:'sold'},{...base,id:'JEA-001'},{...base,id:'JEA-1001'},{...base,id:'1'},{...base,id:'TEXT-001',caption:{en:'Poster mentioning PUMP-001'}}];
const ids=values=>values.map(x=>x.id);

test('an exact reference finds its own listing, not a code mentioned in another title',()=>{
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001'})),['PUMP-001']);
 assert.deepEqual(ids(search.filter(rows,{reference:'001'})),['001']);
 assert.deepEqual(ids(search.filter(rows,{reference:'1'})),['1']);
});
test('exact reference shares duplicate normalization for case, spacing, hyphens and Urdu/Arabic digits',()=>{
 for(const reference of ['pump-001','PUMP001',' pump 001 ','PUMP–001','pump-۰۰۱','pump-٠٠١'])assert.deepEqual(ids(search.filter(rows,{reference})),['PUMP-001'],reference);
});
test('reference preserves leading zeros and requires the complete code',()=>{
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-1'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'JEA-001'})),['JEA-001']);
 assert.deepEqual(ids(search.filter(rows,{reference:'JEA-1001'})),['JEA-1001']);
});
test('ordinary keyword search recognizes compact reference codes alongside city words',()=>{
 assert.deepEqual(ids(search.filter(rows,{query:'jea001 Pattoki'})),['JEA-001']);
 assert.deepEqual(ids(search.filter(rows,{query:'jea۰۰۱ پتوکی'})),['JEA-001']);
 assert.ok(ids(search.filter(rows,{query:'PUMP-001'})).includes('TEXT-001'),'Keyword mode still searches titles');
});
test('exact reference combines with category, status, city, price and area instead of bypassing them',()=>{
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',category:'plots'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',status:'sold'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',city:'Lahore'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',maxPrice:1000000})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',minArea:6,landUnit:'marla'})),[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-001',city:'Pattoki',status:'available',category:'petrol-pumps',maxPrice:2500000,minArea:5,landUnit:'marla'})),['PUMP-001']);
});
test('sold references remain searchable only when the selected status allows them',()=>{
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-002'})),['PUMP-002']);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-002',status:'sold'})),['PUMP-002']);
 assert.deepEqual(ids(search.filter(rows,{reference:'PUMP-002',status:'available'})),[]);
});
test('exact reference never exposes hidden or draft properties',()=>{
 for(const hidden of [{visible:false},{visibility:'hidden'},{draft:true},{isDraft:true},{publicationStatus:'draft'},{visibility:'draft'},{status:'draft'}])assert.deepEqual(search.filter([{...base,id:'PRIVATE-001',...hidden}],{reference:'private001'}),[]);
});
test('invalid reference criteria remain invalid when passed back into the search engine',()=>{
 for(const reference of [true,42,{},[],['001'],'JEA-'+('0'.repeat(101))]){
  const normalized=search.normalizeCriteria({reference});assert.ok(normalized.errors.includes('reference'));
  assert.deepEqual(search.filter(rows,{reference}),[]);
  assert.deepEqual(search.filter(rows,normalized.criteria),[]);
 }
});
test('legacy saved reference spelling and all input property data remain unchanged',()=>{
 const old={...base,id:'old/012'};const values=[...rows,old];const before=JSON.stringify(values);
 assert.deepEqual(ids(search.filter(values,{reference:'OLD/012'})),['old/012']);
 search.filter(values,{reference:'pump 001'});assert.equal(JSON.stringify(values),before);
});
test('empty reference works with the existing filter and ordering defaults',()=>{
 assert.deepEqual(search.normalizeCriteria({reference:'   '}).errors,[]);
 assert.deepEqual(ids(search.filter(rows,{reference:'   '})),ids(search.filter(rows)));
});
