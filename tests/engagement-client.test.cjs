'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let JSDOM;try{({JSDOM}=require('jsdom'));}catch(_){}
const root=path.resolve(__dirname,'..'),source=file=>fs.readFileSync(path.join(root,file),'utf8');
const uid='c4aad60e-cbef-4610-8b34-dc44148d75e1';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){for(let n=0;n<100;n++){if(fn())return;await sleep(10);}throw Error('Timed out waiting for browser state');}
const domTest=(name,fn)=>test(name,{skip:!JSDOM},fn);
function setup({page='gallery',fetch,content={}}={}){
 const dom=new JSDOM('<!doctype html><html lang="en"><body data-page="'+page+'"><main id="main"></main><footer><div class="foot"></div></footer><div id="card"></div><div id="viewer"></div></body></html>',{url:'https://example.test/gallery.html?property='+uid,runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,C={featureControls:{},gallery:[{uid,id:'JSA-001',status:'available'}],call:'tel:+923000970707',whatsapp:'https://wa.me/923000970707',...content};
 const calls=[];w.JSA_CONFIG={url:'https://mock.supabase.test',key:'public-test-key'};
 w.JSA_CONTENT_READY=Promise.resolve(C);w.SITE_CONTENT=C;
 w.JSA_PUBLIC_CONTROLS={apply(content){for(const node of w.document.querySelectorAll('[data-feature]'))node.hidden=!w.JSA_FEATURES.enabled(content,node.dataset.feature);}};
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'));};
 w.eval(source('assets/js/feature-controls.js'));
 w.fetch=async(url,options)=>{const name=new URL(String(url)).pathname.split('/').pop(),body=JSON.parse(options.body);calls.push({name,body});const value=fetch?await fetch(name,body):true;return {ok:true,json:async()=>value};};
 return {w,C,calls,dom,load:async file=>{await w.eval(source(file));await sleep(0);},close:()=>w.close()};
}

domTest('Like buttons batch counts and synchronize card/viewer Like and Unlike',async()=>{
 let liked=false;
 const e=setup({fetch:async(name,body)=>{if(name==='jsa_set_property_like')liked=body.p_liked;return [{property_key:uid,liked,total:liked?1:0}];}});
 try{
  await e.load('assets/js/likes.js');
  const opts={propertyRef:'JSA-001',propertyUid:uid,content:()=>e.C,lang:()=>e.w.document.documentElement.lang};
  const a=e.w.JSA_LIKES.mount(e.w.document.querySelector('#card'),opts),b=e.w.JSA_LIKES.mount(e.w.document.querySelector('#viewer'),opts);
  await until(()=>e.calls.length===1&&a.querySelector('.property-like-count').textContent==='0');
  assert.deepEqual(e.calls[0].body.p_keys,[uid]);
  a.click();await until(()=>a.getAttribute('aria-pressed')==='true'&&!a.disabled);
  assert.equal(b.getAttribute('aria-pressed'),'true');assert.equal(b.querySelector('.property-like-count').textContent,'1');
  b.click();await until(()=>a.getAttribute('aria-pressed')==='false'&&!b.disabled);
  assert.equal(liked,false);assert.equal(e.calls.filter(c=>c.name==='jsa_set_property_like').length,2);
 }finally{e.close();}
});
domTest('a late initial Like count cannot overwrite a completed Like action',async()=>{
 let resolveOld,reads=0;
 const e=setup({fetch:async(name,body)=>{
  if(name==='jsa_property_like_state'&&++reads===1)return new Promise(resolve=>{resolveOld=resolve;});
  if(name==='jsa_set_property_like')return [{property_key:uid,liked:body.p_liked,total:1}];
  return [{property_key:uid,liked:false,total:0}];
 }});
 try{
  await e.load('assets/js/likes.js');const a=e.w.JSA_LIKES.mount(e.w.document.querySelector('#card'),{propertyUid:uid,content:e.C});
  await until(()=>!!resolveOld);a.click();await until(()=>a.getAttribute('aria-pressed')==='true'&&!a.disabled);
  resolveOld([{property_key:uid,liked:false,total:0}]);await sleep(20);
  assert.equal(a.getAttribute('aria-pressed'),'true');assert.equal(a.querySelector('.property-like-count').textContent,'1');
 }finally{e.close();}
});
domTest('Like failure does not fake success and keeps counts and disabled controls honest',async()=>{
 const e=setup({fetch:async name=>{if(name==='jsa_set_property_like')throw Error('network');return [{property_key:uid,liked:false,total:7}];}});
 try{
  await e.load('assets/js/likes.js');const a=e.w.JSA_LIKES.mount(e.w.document.querySelector('#card'),{propertyUid:uid,content:e.C});
  await until(()=>a.querySelector('.property-like-count').textContent==='7');a.click();await until(()=>!e.w.document.querySelector('.property-like-note').hidden);
  assert.equal(a.getAttribute('aria-pressed'),'false');assert.equal(a.querySelector('.property-like-count').textContent,'7');assert.equal(a.disabled,false);
  e.C.featureControls.showLikeCounts=false;e.w.JSA_LIKES.refresh(e.C);assert.equal(a.querySelector('.property-like-count').hidden,true);
  e.C.featureControls.propertyLikes=false;e.w.JSA_LIKES.refresh(e.C);assert.equal(a.hidden,true);
 }finally{e.close();}
});
domTest('Like controls follow Urdu labels without changing the property key',async()=>{
 const e=setup({fetch:async()=>[{property_key:uid,liked:false,total:null}]});
 try{
  await e.load('assets/js/likes.js');const a=e.w.JSA_LIKES.mount(e.w.document.querySelector('#card'),{propertyUid:uid,content:e.C});
  e.w.document.documentElement.lang='ur';await sleep(0);assert.match(a.textContent,/پسند/);assert.equal(a.dataset.propertyLike,uid);assert.equal(a.querySelector('.property-like-count').hidden,true);
 }finally{e.close();}
});
domTest('analytics sends bounded metrics without raw query or customer details',async()=>{
 const e=setup();try{
  await e.load('assets/js/analytics.js');assert.equal(e.calls[0].body.p_event,'page_view');
  await e.w.JSA_ANALYTICS.track('search',{results:0,query:'private words',email:'private@example.test'});
  const body=e.calls[1].body;assert.equal(body.p_result_count,0);assert.equal(body.p_event,'search');assert.equal(body.p_page,'gallery');assert.ok(!JSON.stringify(body).includes('private'));
  assert.match(body.p_session,/^[a-f0-9-]{36}$/);await e.w.JSA_ANALYTICS.track('search',{results:0});assert.equal(e.calls.length,2);
  e.C.featureControls.analytics=false;await e.w.JSA_ANALYTICS.track('property_open',{propertyRef:uid});assert.equal(e.calls.length,2);
 }finally{e.close();}
});
domTest('analytics captures business contact clicks with property context, excluding unrelated contacts',async()=>{
 const e=setup();try{
  await e.load('assets/js/analytics.js');
  const a=e.w.document.createElement('a');a.href='https://wa.me/923000970707?text=hello';a.dataset.propertyKey=uid;a.textContent='WhatsApp';a.addEventListener('click',ev=>ev.preventDefault());e.w.document.body.append(a);a.click();
  await until(()=>e.calls.some(c=>c.body.p_event==='whatsapp_click'));assert.equal(e.calls.find(c=>c.body.p_event==='whatsapp_click').body.p_property_ref,uid);
  a.href='https://wa.me/111111111';a.click();await sleep(10);assert.equal(e.calls.filter(c=>c.body.p_event==='whatsapp_click').length,1);
 }finally{e.close();}
});
domTest('analytics network failures resolve safely and Do Not Track stops collection',async()=>{
 const e=setup({fetch:async()=>{throw Error('offline');}});try{
  await e.load('assets/js/analytics.js');assert.equal(await e.w.JSA_ANALYTICS.track('search',{results:3}),false);
  Object.defineProperty(e.w.navigator,'doNotTrack',{value:'1'});const n=e.calls.length;await e.w.JSA_ANALYTICS.track('property_open',{propertyRef:uid});assert.equal(e.calls.length,n);
 }finally{e.close();}
});
domTest('feedback submits only review fields and property reference, never approval status',async()=>{
 const e=setup({fetch:async()=>true});try{
  await e.load('assets/js/feedback.js');e.w.document.querySelector('.feedback-open').click();
  const form=e.w.document.querySelector('.feedback-form');form.querySelector('#feedback-name').value='Asad';form.querySelector('#feedback-city').value='Kasur';form.querySelector('#feedback-rating').value='5';form.querySelector('#feedback-message').value='The property details were clear and useful.';form.querySelector('input[type=checkbox]').checked=true;
  form.dispatchEvent(new e.w.Event('submit',{bubbles:true,cancelable:true}));await until(()=>e.calls.some(c=>c.name==='jsa_submit_feedback'));
  const body=e.calls.find(c=>c.name==='jsa_submit_feedback').body;assert.equal(body.p_property_ref,'JSA-001');assert.equal(body.p_publication_consent,true);assert.equal('status' in body,false);
  await until(()=>e.w.document.querySelector('.feedback-result').textContent.includes('waiting for admin approval'));
 }finally{e.close();}
});
domTest('feedback errors retain text and approved review rendering does not execute HTML',async()=>{
 const e=setup({page:'home',fetch:async name=>{if(name==='jsa_public_reviews')return [{id:'abc',display_name:'<img onerror=bad()>',rating:4,message:'<script>bad()</script>',city:'Kasur'}];throw Error('offline');}});
 try{
  await e.load('assets/js/feedback.js');await until(()=>e.w.document.querySelector('.review-card'));
  assert.equal(e.w.document.querySelector('.review-card img'),null);assert.equal(e.w.document.querySelector('.review-card script'),null);assert.match(e.w.document.querySelector('.review-card').textContent,/<script>/);
  const form=e.w.document.querySelector('.feedback-form');form.querySelector('#feedback-name').value='Asad';form.querySelector('#feedback-rating').value='4';form.querySelector('#feedback-message').value='Keep this feedback text after network failure.';form.querySelector('input[type=checkbox]').checked=true;
  form.dispatchEvent(new e.w.Event('submit',{bubbles:true,cancelable:true}));await until(()=>form.querySelector('.feedback-result').getAttribute('role')==='alert');
  assert.equal(form.querySelector('#feedback-message').value,'Keep this feedback text after network failure.');assert.equal(form.querySelector('button[type=submit]').disabled,false);
 }finally{e.close();}
});
domTest('disabled feedback cannot be opened or submitted',async()=>{
 const e=setup({content:{featureControls:{feedback:false,reviews:false}}});try{
  await e.load('assets/js/feedback.js');const button=e.w.document.querySelector('.feedback-open');assert.equal(button.hidden,true);button.click();assert.equal(e.w.document.querySelector('dialog').open,false);assert.equal(e.calls.length,0);
 }finally{e.close();}
});
