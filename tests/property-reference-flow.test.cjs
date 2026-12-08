'use strict';
// Component integration: real property editor, content validator and recovery
// snapshots. No network, uploads, authentication or production writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let JSDOM;
try{({JSDOM}=require('jsdom'));}catch(_){}
const root=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const check=(name,fn)=>test(name,{skip:!JSDOM},fn);

function boot({nextReference=1,lang='en'}={}){
 const dom=new JSDOM('<main id="fixture"></main>',{url:'https://example.test/admin/index.html',runScripts:'outside-only'});
 const w=dom.window,fixture=w.document.querySelector('#fixture');
 w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;
 for(const file of ['assets/js/site-content.js','assets/js/feature-controls.js','assets/js/public-theme.js','assets/js/property-details.js','assets/js/category-model.js','assets/js/content-model.js','admin/property-editor.js'])w.eval(source(file));
 const content=w.JSA_MODEL.normalize(w.SITE_CONTENT);content.gallery=[];content.propertySettings.nextReference=nextReference;
 let baseline=clone(content),editor,changed=0,saved=0,canNavigate=true;const messages=[];
 function mount(){fixture.replaceChildren();editor.mount(fixture);}
 editor=w.JSA_PROPERTY_EDITOR.create({getContent:()=>content,getPublishedContent:()=>baseline,getLanguage:()=>lang,
  changed:()=>changed++,onDraftChange:()=>{},showProperties:mount,beforeNavigate:()=>canNavigate,onListChange:mount,onViewChange:()=>{},
  onBackToList:()=>{editor.setView({...editor.getView(),editorKey:''});mount();},onViewClosed:mount,
  saveDraftNow:()=>{saved++;return true;},isBusy:()=>false,message:(text,error)=>messages.push({text,error}),
  previewUrl:value=>value,download:()=>{},queueRemovedImage:()=>{},task:fn=>fn()
 });mount();
 const click=text=>{const b=[...fixture.querySelectorAll('button')].find(item=>item.textContent===text);assert.ok(b,'Missing button '+text);b.click();};
 function restore(snapshot){editor.restore(clone(snapshot));mount();}
 function complete(title='Verified property'){
  const titleInput=fixture.querySelector('[data-property-field="caption.en"]');
  if(titleInput){titleInput.value=title;titleInput.dispatchEvent(new w.Event('input'));}
  const snapshot=editor.snapshot(),draft=snapshot.drafts.find(item=>item.key===snapshot.selectedKey);
  assert.ok(draft,'Select a local draft first');
  Object.assign(draft.property,{caption:{en:title,ur:'تصدیق شدہ پراپرٹی'},location:{province:'Punjab',city:'Pattoki',cityId:'',district:'Kasur',locality:{en:'',ur:''}},photos:['https://images.example.test/poster.webp']});
  restore(snapshot);
 }
 return {w,fixture,content,editor,click,restore,complete,mount,messages,
  changes:()=>changed,saves:()=>saved,plain:()=>clone(editor.snapshot()),
  publishSnapshot:()=>{baseline=clone(content);editor.refreshStatus();},
  blockNavigation:()=>canNavigate=false,close:()=>w.close()};
}

check('nine Add clicks and Save draft do not consume JEA references or change public content',()=>{
 const e=boot({nextReference:10});try{
  const before=clone(e.content);
  for(let i=0;i<9;i++)e.editor.add();
  const drafts=e.plain().drafts;
  assert.equal(drafts.length,9);assert.ok(drafts.every(d=>d.property.id===''));
  assert.equal(new Set(drafts.map(d=>d.property.uid)).size,9,'Each local draft still has a stable private key');
  e.click('Save draft');assert.equal(e.saves(),1);assert.equal(e.changes(),0);
  assert.deepEqual(clone(e.content),before);assert.match(e.fixture.textContent,/Local drafts \(9\)/);
  assert.match(e.fixture.querySelector('.property-reference-note').textContent,/No reference assigned yet/);
 }finally{e.close();}
});

check('incomplete Apply retains the draft, reports missing fields, and consumes no reference',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();const draft=e.plain().drafts[0];e.click('Apply to website changes');
  assert.ok(e.fixture.querySelector('.property-validation-summary'));assert.equal(e.content.gallery.length,0);
  assert.equal(e.content.propertySettings.nextReference,10);assert.equal(e.changes(),0);
  assert.equal(e.plain().drafts[0].key,draft.key);assert.equal(e.plain().drafts[0].property.id,'');
  assert.doesNotMatch(e.fixture.querySelector('.property-validation-summary').textContent,/unique reference is required/i);
 }finally{e.close();}
});

check('successful Apply assigns exactly one reference, ready remains separate from published',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();e.complete();const uid=e.plain().drafts[0].property.uid;e.click('Apply to website changes');
  assert.equal(e.content.gallery[0].id,'JEA-010');assert.equal(e.content.gallery[0].uid,uid);
  assert.equal(e.content.propertySettings.nextReference,11);assert.equal(e.editor.countDrafts(),0);assert.equal(e.changes(),1);
  assert.match(e.fixture.querySelector('.property-admin-count').textContent,/0 published · 1 ready to publish · 0 local drafts/);
  assert.equal(e.fixture.querySelector('.property-row-status').textContent,'Ready to publish');
  e.publishSnapshot();assert.match(e.fixture.querySelector('.property-admin-count').textContent,/1 published · 0 ready to publish/);
  assert.equal(e.fixture.querySelector('.property-row-status').textContent,'Published');
  assert.equal(e.fixture.querySelector('.property-editor-panel h2').textContent,'Published');
 }finally{e.close();}
});

check('whole-site validation failure does not assign or advance a reference before retry succeeds',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();e.complete();e.content.appearance.fontSize=1;
  e.click('Apply to website changes');assert.equal(e.content.gallery.length,0);assert.equal(e.content.propertySettings.nextReference,10);
  assert.equal(e.plain().drafts[0].property.id,'');assert.equal(e.changes(),0);
  e.content.appearance.fontSize=15;e.click('Apply to website changes');
  assert.equal(e.content.gallery[0].id,'JEA-010');assert.equal(e.content.propertySettings.nextReference,11);
 }finally{e.close();}
});

check('legacy reserved reference and existing high-water counter survive restore, Apply and edit',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();e.complete('Earlier draft');let snapshot=e.plain();snapshot.drafts[0].property.id='JEA-007';e.restore(snapshot);
  assert.match(e.fixture.querySelector('.property-reference-note').textContent,/reserved by an earlier draft/);
  e.click('Apply to website changes');assert.equal(e.content.gallery[0].id,'JEA-007');assert.equal(e.content.propertySettings.nextReference,10);
  e.publishSnapshot();const uid=e.content.gallery[0].uid;e.fixture.querySelector('.property-summary-row').click();
  e.complete('Updated earlier property');e.click('Apply to website changes');
  assert.equal(e.content.gallery.length,1);assert.equal(e.content.gallery[0].id,'JEA-007');assert.equal(e.content.gallery[0].uid,uid);
  assert.equal(e.content.propertySettings.nextReference,10);assert.equal(e.fixture.querySelector('.property-row-status').textContent,'Ready to publish');
  assert.match(e.fixture.querySelector('.property-admin-count').textContent,/1 published · 1 ready to publish/,'The earlier published version remains live while edits await Publish');
  e.editor.add();e.complete('Next property');e.click('Apply to website changes');
  assert.equal(e.content.gallery[0].id,'JEA-010');assert.equal(e.content.propertySettings.nextReference,11);
 }finally{e.close();}
});

check('unused legacy draft references still protect their numbers when a new draft is applied',()=>{
 const e=boot({nextReference:2});try{
  e.editor.add();e.complete('Reserved old draft');let snapshot=e.plain();snapshot.drafts[0].property.id='JEA-009';e.restore(snapshot);
  e.editor.add();e.complete('New applied property');e.click('Apply to website changes');
  assert.equal(e.content.gallery[0].id,'JEA-010');assert.equal(e.content.propertySettings.nextReference,11);
  assert.equal(e.plain().drafts[0].property.id,'JEA-009');assert.equal(e.content.gallery.length,1);
 }finally{e.close();}
});

check('a recovered reference collision never overwrites or renumbers the existing listing',()=>{
 const e=boot();try{
  e.editor.add();e.complete('Original published property');e.click('Apply to website changes');e.publishSnapshot();
  const before=clone(e.content),changes=e.changes();e.editor.add();e.complete('Recovered conflicting draft');
  let snapshot=e.plain();snapshot.drafts[0].property.id='JEA-001';e.restore(snapshot);e.click('Apply to website changes');
  assert.match(e.fixture.querySelector('.property-validation-summary').textContent,/reference already belongs/);
  assert.deepEqual(clone(e.content),before);assert.equal(e.changes(),changes);
  assert.equal(e.plain().drafts[0].property.id,'JEA-001');assert.equal(e.plain().drafts[0].property.caption.en,'Recovered conflicting draft');
 }finally{e.close();}
});

check('two recovered drafts sharing an old reserved reference are retained for review',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();e.complete('First recovered draft');e.editor.add();e.complete('Second recovered draft');
  const snapshot=e.plain();for(const draft of snapshot.drafts)draft.property.id='JEA-009';e.restore(snapshot);
  e.click('Apply to website changes');assert.equal(e.content.gallery.length,0);assert.equal(e.content.propertySettings.nextReference,10);
  assert.equal(e.editor.countDrafts(),2);assert.match(e.fixture.querySelector('.property-validation-summary').textContent,/reference already belongs/);
 }finally{e.close();}
});

check('Local drafts clears restrictive filters, retains all work, and Discard removes only the selected draft',()=>{
 const e=boot({nextReference:10});try{
  e.editor.add();e.complete('Keep this draft');e.editor.add();e.complete('Discard only this draft');
  e.editor.setView({...e.editor.getView(),filters:{text:'not found',category:'houses',status:'sold'}});e.mount();
  e.click('Local drafts (2)');assert.deepEqual(clone(e.editor.getView().filters),{text:'',category:'',status:'drafts'});
  assert.equal(e.fixture.querySelectorAll('.property-summary-row').length,2);
  const selected=[...e.fixture.querySelectorAll('.property-summary-row')].find(row=>row.textContent.includes('Discard only this draft'));selected.click();
  e.click('Discard draft');assert.equal(e.editor.countDrafts(),1);assert.equal(e.plain().drafts[0].property.caption.en,'Keep this draft');
  assert.equal(e.content.gallery.length,0);assert.equal(e.content.propertySettings.nextReference,10);assert.equal(e.changes(),0);
 }finally{e.close();}
});

check('unnumbered version-1 draft round trip keeps its UID and resumes the chosen editor step',()=>{
 const e=boot();try{
  e.editor.add();e.complete('Resume on another visit');e.click('Price & area');const snapshot=e.plain(),uid=snapshot.drafts[0].property.uid;
  e.editor.reset();e.restore(snapshot);assert.equal(e.plain().drafts[0].property.uid,uid);assert.equal(e.plain().drafts[0].property.id,'');
  assert.equal(e.editor.getView().step,'pricing');assert.equal(e.fixture.querySelector('[data-property-field="pricePkr"]').value,'');
  assert.equal(e.content.propertySettings.nextReference,1);assert.equal(e.content.gallery.length,0);
 }finally{e.close();}
});

check('Add and Local drafts respect the central navigation/recovery gate',()=>{
 const e=boot();try{
  e.editor.add();e.complete();const snapshot=e.plain();e.blockNavigation();
  e.editor.add();assert.deepEqual(e.plain(),snapshot);e.click('Local drafts (1)');assert.deepEqual(e.plain(),snapshot);
 }finally{e.close();}
});

check('reference exhaustion leaves a complete draft intact instead of producing an unsafe number',()=>{
 const e=boot({nextReference:Number.MAX_SAFE_INTEGER});try{
  e.editor.add();e.complete();e.click('Apply to website changes');
  assert.match(e.fixture.querySelector('.property-validation-summary').textContent,/Reference limit reached/);
  assert.equal(e.content.gallery.length,0);assert.equal(e.content.propertySettings.nextReference,Number.MAX_SAFE_INTEGER);
  assert.equal(e.plain().drafts[0].property.id,'');assert.equal(e.changes(),0);
 }finally{e.close();}
});
