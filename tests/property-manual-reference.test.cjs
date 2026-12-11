'use strict';
// Real editor/model integration with in-memory drafts. No production requests.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const clone=value=>JSON.parse(JSON.stringify(value));

function boot({counter=6,lang='en'}={}){
 const dom=new JSDOM('<main id="fixture"></main>',{url:'https://example.test/admin/index.html',runScripts:'outside-only'}),w=dom.window;
 const fixture=w.document.querySelector('#fixture');w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;
 for(const file of ['assets/js/site-content.js','assets/js/feature-controls.js','assets/js/public-theme.js','assets/js/property-details.js','assets/js/category-model.js','assets/js/content-model.js','admin/property-editor.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
 const content=w.JSA_MODEL.normalize(w.SITE_CONTENT);content.gallery=[];content.propertySettings.nextReference=counter;content.propertySettings.referenceReservations=[];
 let baseline=clone(content),editor,changes=0;const messages=[];
 function mount(){fixture.replaceChildren();editor.mount(fixture);}
 editor=w.JSA_PROPERTY_EDITOR.create({getContent:()=>content,getPublishedContent:()=>baseline,getLanguage:()=>lang,
  changed:()=>changes++,onDraftChange:()=>{},showProperties:mount,beforeNavigate:()=>true,onListChange:mount,onViewChange:()=>{},
  onBackToList:()=>{editor.setView({...editor.getView(),editorKey:''});mount();},onViewClosed:mount,
  saveDraftNow:()=>true,isBusy:()=>false,message:(text,error)=>messages.push({text,error}),previewUrl:value=>value,download:()=>{},queueRemovedImage:()=>{},task:fn=>fn()
 });mount();
 function click(label){const b=[...fixture.querySelectorAll('button')].find(item=>item.textContent===label);assert.ok(b,'Missing button: '+label);b.click();}
 function restore(snapshot){editor.restore(clone(snapshot));mount();}
 function enterReference(value,blur=false){const input=fixture.querySelector('[data-property-field="id"]');assert.ok(input);input.value=value;input.dispatchEvent(new w.Event('input'));if(blur)input.dispatchEvent(new w.Event('blur'));return input;}
 function complete(title='Verified property'){
  const titleInput=fixture.querySelector('[data-property-field="caption.en"]');if(titleInput){titleInput.value=title;titleInput.dispatchEvent(new w.Event('input'));}
  const snapshot=editor.snapshot(),draft=snapshot.drafts.find(d=>d.key===snapshot.selectedKey);
  Object.assign(draft.property,{caption:{en:title,ur:'تصدیق شدہ پراپرٹی'},location:{province:'Punjab',city:'Pattoki',cityId:'pattoki',district:'Kasur',locality:{en:'',ur:''}},photos:['https://images.example.test/poster.webp']});restore(snapshot);
 }
 const apply=()=>click(lang==='ur'?'ویب سائٹ کی تبدیلیوں میں شامل کریں':'Apply to website changes');
 function addApplied(reference,title='Verified property'){editor.add();complete(title);enterReference(reference);apply();return content.gallery[0];}
 function search(value){const input=fixture.querySelector('.property-list-filters input[type="search"]');input.value=value;input.dispatchEvent(new w.Event('input'));}
 return{w,fixture,content,editor,messages,click,restore,complete,enterReference,apply,addApplied,search,mount,changes:()=>changes,plain:()=>clone(editor.snapshot()),publish:()=>{baseline=clone(content);editor.refreshStatus();},close:()=>w.close()};
}

test('manual 001 preserves leading zeros and UID; typing and Save draft reserve no published reference',()=>{
 const e=boot();try{
  e.editor.add();e.complete();const uid=e.plain().drafts[0].property.uid,baseline=clone(e.content);
  const input=e.enterReference('001',true);e.click('Save draft');assert.equal(input.value,'001');
  assert.deepEqual(clone(e.content),baseline);assert.equal(e.changes(),0);
  e.apply();assert.equal(e.content.gallery.length,1);assert.equal(e.content.gallery[0].id,'001');assert.equal(e.content.gallery[0].uid,uid);
  assert.equal(e.content.propertySettings.nextReference,6);
  assert.deepEqual(clone(e.content.propertySettings.referenceReservations),[{reference:'001',propertyKey:uid}]);
 }finally{e.close();}
});

test('manual whitespace, Persian digits and Unicode dashes canonicalize without changing the draft identity',()=>{
 const e=boot();try{
  e.editor.add();e.complete();const uid=e.plain().drafts[0].property.uid;
  const input=e.enterReference('  pump — ۰۰۱  ',true);assert.equal(input.value,'PUMP-001');
  assert.equal(input.dir,'ltr');assert.equal(input.getAttribute('aria-invalid'),'false');
  assert.match(e.fixture.querySelector('.property-reference-note').textContent,/Your chosen reference/);
  e.apply();assert.equal(e.content.gallery[0].id,'PUMP-001');assert.equal(e.content.gallery[0].uid,uid);
 }finally{e.close();}
});

test('manual JEA code advances high-water only on successful Apply; another prefix leaves it unchanged',()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('JEA-025');e.click('Save draft');assert.equal(e.content.propertySettings.nextReference,6);
  e.apply();assert.equal(e.content.propertySettings.nextReference,26);
  e.addApplied('PUMP-900');assert.equal(e.content.propertySettings.nextReference,26);
 }finally{e.close();}
});

test('a blank manual field keeps automatic allocation and Copy disabled',()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('   ',true);
  assert.equal(e.fixture.querySelector('.property-reference-copy').disabled,true);assert.equal(e.plain().drafts[0].property.id,'');
  e.apply();assert.equal(e.content.gallery[0].id,'JEA-006');assert.equal(e.content.propertySettings.nextReference,7);
 }finally{e.close();}
});

for(const status of ['available','sold','hidden'])test('equivalent reference is blocked against '+status+' listing, with all data and draft retained',()=>{
 const e=boot();try{
  const p=e.addApplied('SHOP-001');if(status==='hidden')p.visible=false;else p.status=status;e.publish();
  e.editor.add();e.complete('Second property');const input=e.enterReference('shop ۰۰۱');
  assert.equal(input.getAttribute('aria-invalid'),'true');assert.equal(e.fixture.querySelector('.property-reference-copy').disabled,true);
  const before=clone(e.content),draft=e.plain().drafts[0];e.apply();
  assert.deepEqual(clone(e.content),before);assert.equal(e.editor.countDrafts(),1);assert.equal(e.plain().drafts[0].key,draft.key);
  assert.match(e.fixture.querySelector('.property-validation-summary').textContent,/reference already belongs/);
 }finally{e.close();}
});

test('equivalent manual references in two local drafts are rejected before either becomes a listing',()=>{
 const e=boot();try{
  e.editor.add();e.complete('First draft');e.enterReference('PUMP-001');e.editor.add();e.complete('Second draft');e.enterReference('pump001');
  const before=clone(e.content);e.apply();assert.deepEqual(clone(e.content),before);assert.equal(e.editor.countDrafts(),2);
  assert.equal(e.fixture.querySelector('[data-property-field="id"]').getAttribute('aria-invalid'),'true');
 }finally{e.close();}
});

test('manual reference cannot occupy another listing permanent UUID namespace, including compact form',()=>{
 const e=boot();try{
  const p=e.addApplied('PUMP-001');e.editor.add();e.complete('Another property');e.enterReference(p.uid.replace(/-/g,''));
  const before=clone(e.content);e.apply();assert.deepEqual(clone(e.content),before);assert.ok(e.fixture.querySelector('.property-validation-summary'));
 }finally{e.close();}
});

test('malformed reference stays editable; correcting it succeeds without consuming a failed number',()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('PUMP/#001');const uid=e.plain().drafts[0].property.uid,before=clone(e.content);
  e.apply();assert.deepEqual(clone(e.content),before);assert.equal(e.plain().drafts[0].property.id,'PUMP/#001');
  e.enterReference('PUMP-001');e.apply();assert.equal(e.content.gallery[0].id,'PUMP-001');assert.equal(e.content.gallery[0].uid,uid);
 }finally{e.close();}
});

test('failed whole-site validation neither changes manual text nor creates a reservation',()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('house 001');e.content.appearance.fontSize=1;
  const before=clone(e.content);e.apply();assert.deepEqual(clone(e.content),before);assert.equal(e.plain().drafts[0].property.id,'house 001');
  e.content.appearance.fontSize=15;e.apply();assert.equal(e.content.gallery[0].id,'HOUSE-001');assert.equal(e.content.propertySettings.referenceReservations.length,1);
 }finally{e.close();}
});

test('manual reference round trip retains value, manual mode and draft UUID',()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('plot ۰۰۹');const snapshot=e.plain(),uid=snapshot.drafts[0].property.uid;
  e.editor.reset();e.restore(snapshot);assert.equal(e.plain().drafts[0].property.id,'plot ۰۰۹');assert.equal(e.plain().drafts[0].manualReference,true);
  assert.match(e.fixture.querySelector('.property-reference-note').textContent,/Your chosen reference/);
  e.apply();assert.equal(e.content.gallery[0].id,'PLOT-009');assert.equal(e.content.gallery[0].uid,uid);
 }finally{e.close();}
});

test('applied reference is readonly and remains fixed while other property details are edited',()=>{
 const e=boot();try{
  const p=e.addApplied('HOUSE-001'),uid=p.uid;e.publish();e.fixture.querySelector('.property-summary-row').click();
  const input=e.fixture.querySelector('[data-property-field="id"]');assert.equal(input.readOnly,true);assert.equal(input.value,'HOUSE-001');
  e.complete('Updated title');e.apply();assert.equal(e.content.gallery[0].caption.en,'Updated title');assert.equal(e.content.gallery[0].id,'HOUSE-001');assert.equal(e.content.gallery[0].uid,uid);
  assert.equal(e.content.propertySettings.referenceReservations.length,1);
 }finally{e.close();}
});

test('restoring tampered ID or UID cannot rename an applied listing',()=>{
 const e=boot();try{
  e.addApplied('HOUSE-001');e.publish();e.fixture.querySelector('.property-summary-row').click();
  e.complete('Verified property');
  const original=e.plain(),before=clone(e.content);
  const idChanged=clone(original);idChanged.drafts[0].property.id='HOUSE-002';e.restore(idChanged);e.apply();assert.deepEqual(clone(e.content),before);assert.ok(e.fixture.querySelector('.property-validation-summary'));
  const uidChanged=clone(original);uidChanged.drafts[0].property.uid='21d4694e-2819-4214-b726-eae006e26be4';e.restore(uidChanged);e.apply();assert.deepEqual(clone(e.content),before);assert.ok(e.fixture.querySelector('.property-validation-summary'));
 }finally{e.close();}
});

test('saved legacy reference equal to its own UUID stays editable, while a new manual UUID reference is rejected',()=>{
 const e=boot();try{
  const p=e.addApplied('LEGACY-001'),uid=p.uid;p.id=uid;
  e.content.propertySettings.referenceReservations=[{reference:uid,propertyKey:uid}];
  e.publish();e.fixture.querySelector('.property-summary-row').click();
  assert.equal(e.fixture.querySelector('[data-property-field="id"]').readOnly,true);
  e.complete('Updated legacy title');e.apply();
  assert.equal(e.content.gallery.length,1);assert.equal(e.content.gallery[0].caption.en,'Updated legacy title');
  assert.equal(e.content.gallery[0].id,uid);assert.equal(e.content.gallery[0].uid,uid);assert.equal(e.editor.countDrafts(),0);
  e.editor.add();e.complete('New property');e.enterReference(uid);const before=clone(e.content);e.apply();
  assert.deepEqual(clone(e.content),before);assert.equal(e.editor.countDrafts(),1);assert.ok(e.fixture.querySelector('.property-validation-summary'));
 }finally{e.close();}
});

test('deleting a listing keeps its reserved custom reference unavailable to new properties',()=>{
 const e=boot();try{
  const uid=e.addApplied('PUMP-001').uid;e.fixture.querySelector('.property-summary-row').click();e.click('Review');e.click('Remove listing from website');
  assert.equal(e.content.gallery.length,0);assert.deepEqual(clone(e.content.propertySettings.referenceReservations),[{reference:'PUMP-001',propertyKey:uid}]);
  e.editor.add();e.complete('Different property');e.enterReference('pump001');const before=clone(e.content);e.apply();assert.deepEqual(clone(e.content),before);
 }finally{e.close();}
});

test('automatic allocation skips reserved historical JEA codes even after counter is lowered',()=>{
 const e=boot();try{
  e.addApplied('JEA-025');e.fixture.querySelector('.property-summary-row').click();e.click('Review');e.click('Remove listing from website');e.content.propertySettings.nextReference=1;
  e.editor.add();e.complete('Fresh automatic property');e.apply();assert.equal(e.content.gallery[0].id,'JEA-026');assert.equal(e.content.propertySettings.nextReference,27);
 }finally{e.close();}
});

test('admin list search finds references with different case, missing separators and Urdu digits',()=>{
 const e=boot();try{
  e.addApplied('PUMP-001','Petrol pump');e.addApplied('HOUSE-002','House');
  for(const query of ['pump001','PUMP 001','پمپ', 'pump-۰۰۱']){
   e.search(query);const rows=[...e.fixture.querySelectorAll('.property-summary-row')];
   if(query==='پمپ')assert.equal(rows.length,0);else{assert.equal(rows.length,1);assert.match(rows[0].textContent,/PUMP-001/);}
  }
 }finally{e.close();}
});

test('Urdu editor exposes reference validation, LTR code and copy button without English-only labels',()=>{
 const e=boot({lang:'ur'});try{
  e.editor.add();e.complete();const input=e.enterReference('PUMP-۰۰۱',true);assert.equal(input.value,'PUMP-001');assert.equal(input.dir,'ltr');
  assert.match(e.fixture.querySelector('.property-reference-field label').textContent,/حوالہ/);assert.match(e.fixture.querySelector('.property-reference-copy').textContent,/کاپی/);
  assert.equal(e.fixture.querySelector('.property-reference-status').getAttribute('role'),'status');e.apply();assert.equal(e.content.gallery[0].id,'PUMP-001');
 }finally{e.close();}
});

test('Copy reference reports only actual clipboard success and provides honest selection fallback',async()=>{
 const e=boot();try{
  e.editor.add();e.complete();e.enterReference('pump-001');const copied=[];
  Object.defineProperty(e.w.navigator,'clipboard',{configurable:true,value:{writeText:async value=>copied.push(value)}});
  e.fixture.querySelector('.property-reference-copy').click();await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(copied,['PUMP-001']);assert.equal(e.messages.at(-1).error,undefined);
  Object.defineProperty(e.w.navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Permission denied');}}});
  e.fixture.querySelector('.property-reference-copy').click();await new Promise(resolve=>setImmediate(resolve));assert.equal(e.messages.at(-1).error,true);assert.match(e.messages.at(-1).text,/Automatic copy is unavailable/);
 }finally{e.close();}
});
