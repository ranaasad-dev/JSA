'use strict';
// Real editor + real validation, with deterministic suggestion fixtures for
// merge/race conditions. No authentication, uploads or production requests.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let JSDOM;
try{({JSDOM}=require('jsdom'));}catch(_){}
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const check=(name,fn)=>test(name,{skip:!JSDOM},fn);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const pattoki={id:'pattoki',city:'Pattoki',name:{en:'Pattoki',ur:'پتوکی'},district:'Kasur',province:'Punjab',aliases:['Patoki']};
const suggestion=(id,values,label=id)=>({id,label:{en:label,ur:'تجویز کردہ تفصیل'},display:{en:JSON.stringify(values),ur:'تصدیق شدہ قدر'},source:'Source: '+label,values});

function boot({lang='en',suggestions=null,cities=()=>Promise.resolve([pattoki])}={}){
 const dom=new JSDOM('<main id="fixture"></main>',{url:'https://example.test/admin/index.html',runScripts:'outside-only'});
 const w=dom.window,fixture=w.document.querySelector('#fixture');
 w.document.documentElement.lang=lang;w.document.documentElement.dir=lang==='ur'?'rtl':'ltr';
 w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;
 for(const file of ['assets/js/site-content.js','assets/js/feature-controls.js','assets/js/public-theme.js','assets/js/property-details.js','assets/js/category-model.js','assets/js/content-model.js','admin/property-intake.js','admin/property-intake-panel.js','admin/property-editor.js'])w.eval(read(file));
 w.JSA_LOCATIONS={cities,attachCity:()=>({destroy(){}}),attachLocality:()=>({destroy(){}}),findCity:()=>null};
 if(suggestions)w.JSA_PROPERTY_INTAKE={maxTextLength:12000,parse:()=>({suggestions:clone(suggestions),warnings:[]})};
 const content=w.JSA_MODEL.normalize(w.SITE_CONTENT);content.gallery=[];content.propertySettings.nextReference=7;
 const baseline=clone(content);let editor,changed=0,draftChanges=0,busy=false;const messages=[];
 function mount(){fixture.replaceChildren();editor.mount(fixture);}
 editor=w.JSA_PROPERTY_EDITOR.create({getContent:()=>content,getPublishedContent:()=>baseline,getLanguage:()=>lang,
  changed:()=>changed++,onDraftChange:()=>draftChanges++,showProperties:mount,beforeNavigate:()=>true,
  onListChange:mount,onViewChange:()=>{},onBackToList:()=>{editor.setView({...editor.getView(),editorKey:''});mount();},onViewClosed:mount,
  saveDraftNow:()=>true,isBusy:()=>busy,message:(text,error)=>messages.push({text,error}),
  previewUrl:value=>value,download:()=>{},queueRemovedImage:()=>{},task:fn=>fn()
 });mount();editor.add();
 const query=selector=>fixture.querySelector(selector);
 const plain=()=>clone(editor.snapshot());
 const draft=()=>plain().drafts.find(item=>item.key===plain().selectedKey);
 const restore=value=>{editor.restore(clone(value));mount();};
 function enter(text){const input=query('[data-intake-source]');assert.ok(input,'Details intake is mounted in the real property editor');query('details.property-intake').open=true;input.value=text;input.dispatchEvent(new w.Event('input',{bubbles:true}));}
 async function analyze(text='Verified original property details'){
  enter(text);query('[data-intake-analyze]').click();await tick();await tick();
 }
 function choose(id,checked=true){const input=query('[data-intake-choice="'+id+'"]');assert.ok(input,'Missing suggestion '+id);input.checked=checked;input.dispatchEvent(new w.Event('change',{bubbles:true}));}
 function confirm(selector){const input=query(selector);assert.ok(input,'Confirmation must be shown');input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));}
 function merge(){const action=query('[data-intake-merge]');assert.ok(action,'Merge action missing');action.click();}
 return {w,fixture,content,editor,query,plain,draft,restore,enter,analyze,choose,confirm,merge,mount,messages,
  changes:()=>changed,draftChanges:()=>draftChanges,setBusy:value=>busy=value,close:()=>w.close()};
}

check('preview is private; repeated analysis keeps one draft and consumes no reference',async()=>{
 const e=boot({suggestions:[suggestion('price',{pricePkr:60000000,ratePkr:null,priceBasis:'total'}),suggestion('area',{landArea:62,landUnit:'marla'})]});try{
  const before=clone(e.content),key=e.draft().key;
  await e.analyze('Demand: 6 Cr\nLand: 62 Marla\nPRIVATE DESIGN NOTE');
  assert.deepEqual(clone(e.content),before);assert.equal(e.changes(),0);assert.equal(e.draft().property.pricePkr,null);
  await e.analyze('Demand: 6 Cr\nLand: 62 Marla\nPRIVATE DESIGN NOTE');
  assert.equal(e.plain().drafts.length,1);assert.equal(e.draft().key,key);assert.equal(e.draft().property.id,'');
  e.merge();
  assert.equal(e.draft().property.pricePkr,60000000);assert.equal(e.draft().property.landArea,62);assert.equal(e.draft().property.landUnit,'marla');
  assert.equal(e.draft().key,key);assert.equal(e.draft().property.id,'');assert.equal(e.content.propertySettings.nextReference,7);
  assert.deepEqual(clone(e.content),before);assert.equal(e.changes(),0);assert.ok(e.draftChanges()>0);
 }finally{e.close();}
});

check('existing price is protected by default; explicit replacement updates the whole price group and clears invalid raw values',async()=>{
 const e=boot({suggestions:[suggestion('price',{pricePkr:60000000,ratePkr:null,priceBasis:'total'})]});try{
  let saved=e.plain();Object.assign(saved.drafts[0].property,{pricePkr:null,ratePkr:250000,priceBasis:'acre'});
  saved.drafts[0].rawNumbers={pricePkr:'bad price',ratePkr:'bad rate',landArea:'bad area'};
  saved.drafts[0].denominations={pricePkr:100000,ratePkr:1};e.restore(saved);
  await e.analyze();assert.equal(e.query('[data-intake-choice="price"]').checked,false);
  e.merge();assert.equal(e.draft().property.ratePkr,250000);assert.equal(e.draft().property.pricePkr,null);
  e.choose('price');e.merge();
  const draft=e.draft();assert.equal(draft.property.pricePkr,60000000);assert.equal(draft.property.ratePkr,null);assert.equal(draft.property.priceBasis,'total');
  assert.equal(draft.rawNumbers.pricePkr,undefined);assert.equal(draft.rawNumbers.ratePkr,undefined);assert.equal(draft.rawNumbers.landArea,'bad area');
 }finally{e.close();}
});

check('category details stay disabled until the correct category is selected; old details require explicit confirmation',async()=>{
 const e=boot({suggestions:[suggestion('category',{category:'petrol-pump'}),suggestion('details.brand',{'details.brand':'Vital'})]});try{
  let saved=e.plain();saved.drafts[0].property.category='houses';saved.drafts[0].property.details={bedrooms:4};e.restore(saved);
  await e.analyze();assert.equal(e.query('[data-intake-choice="category"]').checked,false);assert.equal(e.query('[data-intake-choice="details.brand"]').disabled,true);
  e.choose('category');assert.equal(e.query('[data-intake-choice="details.brand"]').disabled,false);e.choose('details.brand');
  assert.equal(e.query('[data-intake-merge]').disabled,true);e.merge();assert.equal(e.draft().property.category,'houses');
  e.confirm('[data-intake-confirm-category]');e.merge();
  assert.equal(e.draft().property.category,'petrol-pump');assert.equal(e.draft().property.details.brand,'Vital');assert.equal(e.draft().property.details.bedrooms,undefined);
 }finally{e.close();}
});

check('changing city cannot silently keep an unrelated old locality',async()=>{
 const e=boot({suggestions:[suggestion('city',{'location.cityId':'pattoki','location.city':pattoki.name,'location.district':'Kasur','location.province':'Punjab'})]});try{
  let saved=e.plain();saved.drafts[0].property.location={province:'Punjab',cityId:'lahore',city:{en:'Lahore',ur:'لاہور'},district:'Lahore',locality:{en:'Old Lahore locality',ur:''}};e.restore(saved);
  await e.analyze();assert.equal(e.query('[data-intake-choice="city"]').checked,false);e.choose('city');
  assert.equal(e.query('[data-intake-merge]').disabled,true);e.confirm('[data-intake-confirm-city]');e.merge();
  const location=e.draft().property.location;assert.equal(location.cityId,'pattoki');assert.equal(location.district,'Kasur');
  assert.ok(!location.locality||JSON.stringify(location.locality)==='{"en":"","ur":""}'||location.locality==='');
 }finally{e.close();}
});

check('a monthly rental rate waits for a compatible selected transaction',async()=>{
 const e=boot({suggestions:[suggestion('transaction',{transaction:'rent'}),suggestion('price',{pricePkr:null,ratePkr:50000,priceBasis:'month'})]});try{
  await e.analyze('House for rent\nMonthly rent: PKR 50000');
  assert.equal(e.query('[data-intake-choice="transaction"]').checked,false);assert.equal(e.query('[data-intake-choice="price"]').disabled,true);
  e.merge();assert.equal(e.draft().property.transaction,'sale');assert.equal(e.draft().property.ratePkr,null);
  e.choose('transaction');assert.equal(e.query('[data-intake-choice="price"]').disabled,false);e.choose('price');e.merge();
  assert.equal(e.draft().property.transaction,'rent');assert.equal(e.draft().property.priceBasis,'month');assert.equal(e.draft().property.ratePkr,50000);
  assert.equal(e.content.gallery.length,0);assert.equal(e.content.propertySettings.nextReference,7);
 }finally{e.close();}
});

check('editing source invalidates the old preview before any merge',async()=>{
 const e=boot({suggestions:[suggestion('price',{pricePkr:60000000,ratePkr:null,priceBasis:'total'})]});try{
  await e.analyze('Demand: 6 Cr');e.enter('Demand: 7 Cr');
  const merge=e.query('[data-intake-merge]');if(merge)merge.click();
  assert.equal(e.draft().property.pricePkr,null);assert.equal(e.changes(),0);
  assert.ok(!merge||merge.disabled||!e.query('[data-intake-choice="price"]'),'Old source suggestions are no longer actionable');
 }finally{e.close();}
});

check('a late city lookup cannot restore a stale preview after the source changed',async()=>{
 let finish;
 const e=boot({suggestions:[suggestion('price',{pricePkr:60000000,ratePkr:null,priceBasis:'total'})],cities:()=>new Promise(resolve=>{finish=resolve;})});try{
  e.enter('Demand: 6 Cr');e.query('[data-intake-analyze]').click();await tick();
  e.enter('Demand: 7 Cr');finish([pattoki]);await tick();await tick();
  const merge=e.query('[data-intake-merge]');if(merge)merge.click();
  assert.equal(e.draft().property.pricePkr,null);assert.equal(e.draft().intake.source,'Demand: 7 Cr');
  assert.ok(!merge||merge.disabled||!e.query('[data-intake-choice="price"]'));
 }finally{e.close();}
});

check('a late lookup for a closed editor cannot populate another draft',async()=>{
 let finish;
 const e=boot({suggestions:[suggestion('price',{pricePkr:60000000,ratePkr:null,priceBasis:'total'})],cities:()=>new Promise(resolve=>{finish=resolve;})});try{
  e.enter('Demand: 6 Cr');e.query('[data-intake-analyze]').click();await tick();const firstKey=e.draft().key;
  e.editor.add();finish([pattoki]);await tick();await tick();
  assert.notEqual(e.draft().key,firstKey);assert.equal(e.draft().property.pricePkr,null);assert.equal(e.plain().drafts.length,2);
  assert.ok(!e.query('[data-intake-choice="price"]'));assert.equal(e.changes(),0);assert.equal(e.content.propertySettings.nextReference,7);
 }finally{e.close();}
});

check('raw source survives local recovery but is excluded when the listing is applied',async()=>{
 const e=boot({suggestions:[suggestion('caption',{'caption.en':'Verified pump property'})]});try{
  const source='Title: Verified pump property\nPRIVATE NOTE: not for the public website';
  await e.analyze(source);e.merge();let saved=e.plain();e.restore(saved);
  assert.equal(e.query('[data-intake-source]').value,source);assert.equal(e.draft().intake.source,source);
  assert.equal(e.draft().property.intake,undefined);assert.equal(e.draft().property.source,undefined);
  saved=e.plain();Object.assign(saved.drafts[0].property,{location:{province:'Punjab',city:'Pattoki',cityId:'pattoki',district:'Kasur',locality:{en:'',ur:''}},photos:['https://images.example.test/poster.webp']});e.restore(saved);
  e.query('[data-apply-draft="property"]').click();
  assert.equal(e.content.gallery.length,1);assert.equal(e.content.gallery[0].id,'JEA-007');assert.equal(e.content.propertySettings.nextReference,8);
  assert.doesNotMatch(JSON.stringify(e.content.gallery[0]),/PRIVATE NOTE|not for the public website|intake/);assert.equal(e.content.gallery[0].caption.en,'Verified pump property');
 }finally{e.close();}
});

check('suggestion text is inert markup and Urdu labels are readable',async()=>{
 const unsafe='<img src=x onerror="window.intakeUnsafe=true">';
 const row=suggestion('caption',{'caption.ur':'پتوکی میں پراپرٹی'});row.label.ur=unsafe;row.display.ur=unsafe;row.source=unsafe;
 const e=boot({lang:'ur',suggestions:[row]});try{
  await e.analyze('عنوان: پتوکی میں پراپرٹی');
  assert.match(e.query('[data-intake-results]').textContent,/<img src=x/);assert.equal(e.query('[data-intake-results] img'),null);assert.equal(e.w.intakeUnsafe,undefined);
  e.merge();assert.equal(e.draft().property.caption.ur,'پتوکی میں پراپرٹی');assert.equal(e.draft().property.id,'');
 }finally{e.close();}
});

check('real text parser can suggest price, area and a matched city without publishing',async()=>{
 const e=boot();try{
  await e.analyze('Title: Verified petrol pump\nPetrol Pump FOR SALE\nLocation: Patoki\nDemand: 6 Cr\nLand: 62 Marls\nPetrol: 1800\nDiesel: 600\nTyre shop\nTuck shop');
  assert.ok(e.query('[data-intake-choice="price"]'));assert.ok(e.query('[data-intake-choice="area"]'));assert.ok(e.query('[data-intake-choice="city"]'));
  e.merge();const property=e.draft().property;
  assert.equal(property.pricePkr,60000000);assert.equal(property.landArea,62);assert.equal(property.landUnit,'marla');assert.equal(property.location.cityId,'pattoki');
  assert.equal(property.details.dailyPetrol,undefined);assert.equal(property.details.dailyDiesel,undefined);assert.equal(property.id,'');
  assert.equal(e.content.gallery.length,0);assert.equal(e.changes(),0);
 }finally{e.close();}
});
