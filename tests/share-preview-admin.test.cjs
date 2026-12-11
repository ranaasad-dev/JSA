'use strict';
// Settings UI boundary tests: uploads and published HTML reads are fixtures.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
let JSDOM;try{({JSDOM}=require('jsdom'));}catch(_){}
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'admin/share-preview-admin.js'),'utf8');
const clone=value=>JSON.parse(JSON.stringify(value));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const check=(name,fn)=>test(name,{skip:!JSDOM},fn);
const originalImage='https://images.example.test/original.jpg';
const nextImage='https://images.example.test/new.jpg';
const bi=(en,ur='')=>({en,ur});
const contentFixture=()=>({seo:{title:bi('Joyia Estate Advisor','جوئیہ اسٹیٹ ایڈوائزر'),description:bi('Confirmed properties','تصدیق شدہ پراپرٹیز'),shareImage:originalImage},brand:bi('Joyia'),gallery:[{id:'001'}],propertySettings:{nextReference:6}});
const prepared=src=>({src,width:1200,height:630,type:'image/jpeg'});
function response({image=originalImage,state='published',title='Published title',description='Published description',status=200,body,headers={}}={}){
 return new Response(body??`<!doctype html><html><head><meta property="og:title" content="${title}"><meta property="og:description" content="${description}">${image?`<meta property="og:image" content="${image}">`:''}</head><body></body></html>`,{status,headers:{'Content-Type':'text/html',...(state?{'X-JSA-Share-Preview':state}:{}),...headers}});
}
function boot({language='en',upload=async()=>prepared(nextImage),fetch=async()=>response(),initial=contentFixture(),clipboard=null,url='https://example.test/admin/index.html'}={}){
 const dom=new JSDOM('<main id="editor"></main>',{url,runScripts:'outside-only'}),w=dom.window;
 w.document.documentElement.lang=language;w.document.documentElement.dir=language==='ur'?'rtl':'ltr';
 if(clipboard)Object.defineProperty(w.navigator,'clipboard',{value:clipboard,configurable:true});
 let content=clone(initial),published=clone(initial),changed=0,busy=false,uploadCalls=0,fetchCalls=[];
 const queued=[],messages=[];w.fetch=async(...args)=>{fetchCalls.push(args);return fetch(...args);};
 w.eval(source);const container=w.document.querySelector('#editor');
 const ctx={container,getContent:()=>content,getPublishedContent:()=>published,getLanguage:()=>language,
  changed:()=>changed++,uploadShareImage:async file=>{uploadCalls++;return upload(file);},queueRemovedImage:url=>queued.push(url),message:(text,error)=>messages.push({text,error}),task:fn=>fn(),isBusy:()=>busy};
 let cleanup=w.JSA_SHARE_PREVIEW_ADMIN.render(ctx);
 const q=selector=>container.querySelector(selector);
 function choose(file=new w.File(['poster'], 'poster.png',{type:'image/png'})){
  const input=q('[data-share-preview-file]');Object.defineProperty(input,'files',{value:[file],configurable:true});input.dispatchEvent(new w.Event('change',{bubbles:true}));
 }
 function set(field,value){const input=q('[data-share-preview-field="'+field+'"]');input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}));}
 function mount(){cleanup?.();container.replaceChildren();cleanup=w.JSA_SHARE_PREVIEW_ADMIN.render(ctx);}
 return{w,q,choose,set,mount,queued,messages,ctx,fetchCalls,content:()=>content,published:()=>published,
  replaceContent:value=>content=value,publish:()=>{published=clone(content);cleanup.refresh();},setPublished:value=>published=value,
  changes:()=>changed,uploadCalls:()=>uploadCalls,setBusy:value=>busy=value,cleanup:()=>cleanup(),close:()=>{cleanup();w.close();}};
}

check('render and text edits keep the published snapshot unchanged and optional fields compact',()=>{
 const e=boot();try{
  const baseline=clone(e.content()),published=clone(e.published());
  assert.deepEqual(e.content(),baseline);assert.equal(e.changes(),0);assert.equal(e.fetchCalls.length,0);
  assert.equal(e.q('[data-share-preview-text-settings]').open,false);
  e.set('title.en','New business title');e.set('description.ur','نئی تصدیق شدہ تفصیلات');
  assert.equal(e.content().seo.title.en,'New business title');assert.equal(e.content().seo.description.ur,'نئی تصدیق شدہ تفصیلات');
  assert.deepEqual(e.published(),published);assert.deepEqual(e.content().gallery,baseline.gallery);assert.equal(e.content().propertySettings.nextReference,6);
  assert.equal(e.fetchCalls.length,0);assert.equal(e.q('[data-share-preview-state]').dataset.pending,'true');
  assert.equal(e.q('[data-share-preview-title]').textContent,'New business title');
  e.publish();assert.equal(e.q('[data-share-preview-state]').dataset.pending,'false');
 }finally{e.close();}
});
check('upload replaces only the local sharing image, preserves bilingual settings and queues the old image after success',async()=>{
 const e=boot();try{
  const baseline=clone(e.published());e.choose();await tick();await tick();
  assert.equal(e.content().seo.shareImage,nextImage);assert.equal(e.content().seo.shareImageWidth,1200);assert.equal(e.content().seo.shareImageHeight,630);assert.equal(e.content().seo.shareImageType,'image/jpeg');
  assert.deepEqual(e.content().seo.title,baseline.seo.title);assert.deepEqual(e.published(),baseline);
  assert.deepEqual(e.queued,[originalImage]);assert.equal(e.changes(),1);assert.equal(e.q('[data-share-preview-image]').src,nextImage);
  assert.match(e.q('[data-share-preview-status]').textContent,/Publish changes/);assert.equal(e.q('[data-share-preview-upload]').disabled,false);
 }finally{e.close();}
});
check('upload failure or invalid preparation keeps the previous poster and does not queue it for deletion',async()=>{
 for(const upload of [async()=>{throw Error('Upload unavailable');},async()=>({src:nextImage,width:300,height:400,type:'image/webp'}),async()=>prepared('javascript:alert(1)')]){
  const e=boot({upload});try{
   const baseline=clone(e.content());e.choose();await tick();await tick();
   assert.deepEqual(e.content(),baseline);assert.equal(e.changes(),0);assert.deepEqual(e.queued,[]);
   assert.equal(e.q('[data-share-preview-status]').dataset.error,'true');assert.equal(e.q('[data-share-preview-upload]').disabled,false);
  }finally{e.close();}
 }
});
check('unsupported, empty or oversized uploads are rejected before the uploader is called',async()=>{
 const e=boot();try{
  e.choose(new e.w.File(['x'],'script.svg',{type:'image/svg+xml'}));await tick();
  e.choose(new e.w.File([],'empty.jpg',{type:'image/jpeg'}));await tick();
  const big=new e.w.File(['x'],'big.jpg',{type:'image/jpeg'});Object.defineProperty(big,'size',{value:20*1024*1024+1});e.choose(big);await tick();
  assert.equal(e.uploadCalls(),0);assert.equal(e.content().seo.shareImage,originalImage);assert.equal(e.changes(),0);
 }finally{e.close();}
});
check('an upload completing after leaving the editor cannot replace content or the next preview',async()=>{
 let finish;const e=boot({upload:()=>new Promise(resolve=>finish=resolve)});try{
  const baseline=clone(e.content());e.choose();await tick();e.cleanup();
  const replacement=clone(baseline);replacement.seo.shareImage='https://images.example.test/different.jpg';e.replaceContent(replacement);e.mount();
  finish(prepared(nextImage));await tick();await tick();
  assert.equal(e.content().seo.shareImage,'https://images.example.test/different.jpg');assert.equal(e.changes(),0);assert.equal(e.q('[data-share-preview-image]').src,'https://images.example.test/different.jpg');
  assert.deepEqual(e.queued,[nextImage],'Only the abandoned upload is marked for later unused-media review');
 }finally{e.close();}
});
check('a newer image choice made during upload is protected while unrelated text edits survive',async()=>{
 let finish;const e=boot({upload:()=>new Promise(resolve=>finish=resolve)});try{
  e.choose();await tick();e.set('title.en','Title changed while upload runs');
  e.content().seo.shareImage='https://images.example.test/newer-choice.jpg';finish(prepared(nextImage));await tick();await tick();
  assert.equal(e.content().seo.shareImage,'https://images.example.test/newer-choice.jpg');assert.equal(e.content().seo.title.en,'Title changed while upload runs');assert.deepEqual(e.queued,[nextImage]);
 }finally{e.close();}
});
check('published preview uses a fixed same-site request and verifies saved rather than unsaved image settings',async()=>{
 const e=boot();try{
  e.content().seo.shareImage=nextImage;
  e.q('[data-share-preview-check]').click();await tick();await tick();
  assert.equal(String(e.fetchCalls[0][0]),e.q('[data-share-preview-link]').value);
  const options=e.fetchCalls[0][1];assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
  assert.equal(e.q('[data-share-preview-status]').dataset.error,'false');assert.match(e.q('[data-share-preview-status]').textContent,/updates are active/);
  assert.equal(e.q('.share-preview-published-image').src,originalImage);assert.equal(e.content().seo.shareImage,nextImage);
  assert.equal(e.q('[data-share-preview-result]').hidden,false);assert.equal(e.changes(),0);
 }finally{e.close();}
});
check('missing deployment marker, fallback response and HTTP failure never report an active verified preview',async()=>{
 for(const fetch of [async()=>response({state:null}),async()=>response({state:'fallback'}),async()=>response({status:503})]){
  const e=boot({fetch});try{
   e.q('[data-share-preview-check]').click();await tick();await tick();
   assert.equal(e.q('[data-share-preview-status]').dataset.error,'true');assert.doesNotMatch(e.q('[data-share-preview-status]').textContent,/updates are active/);
   assert.equal(e.q('[data-share-preview-result]').hidden,true);assert.equal(e.q('[data-share-preview-check]').disabled,false);assert.equal(e.changes(),0);
  }finally{e.close();}
 }
});
check('a server image different from the saved snapshot is shown honestly with a reload message',async()=>{
 const e=boot({fetch:async()=>response({image:nextImage})});try{
  e.q('[data-share-preview-check]').click();await tick();await tick();
  assert.equal(e.q('.share-preview-published-image').src,nextImage);assert.match(e.q('[data-share-preview-status]').textContent,/different published poster/);
  assert.equal(e.q('[data-share-preview-status]').dataset.error,'true');assert.equal(e.content().seo.shareImage,originalImage);
 }finally{e.close();}
});
check('unsafe or incomplete returned metadata cannot be labelled verified or inserted as executable markup',async()=>{
 for(const fetch of [async()=>response({image:'javascript:alert(1)'}),async()=>response({image:''}),async()=>response({title:' '}),async()=>response({body:'<html><head></head><body><script>window.bad=true</script></body></html>'})]){
  const e=boot({fetch});try{
   e.q('[data-share-preview-check]').click();await tick();await tick();
   assert.equal(e.q('[data-share-preview-status]').dataset.error,'true');assert.equal(e.q('[data-share-preview-result]').hidden,true);assert.equal(e.w.bad,undefined);
  }finally{e.close();}
 }
});
check('parallel checks are deduplicated and a check arriving after cleanup has no effect',async()=>{
 let finish;const e=boot({fetch:()=>new Promise(resolve=>finish=resolve)});try{
  e.q('[data-share-preview-check]').click();e.q('[data-share-preview-check]').click();await tick();assert.equal(e.fetchCalls.length,1);
  e.cleanup();e.mount();finish(response());await tick();await tick();
  assert.equal(e.q('[data-share-preview-result]').hidden,true);assert.equal(e.q('[data-share-preview-status]').textContent,'');
 }finally{e.close();}
});
check('publishing while a preview check runs invalidates the older response',async()=>{
 let finish;const e=boot({fetch:()=>new Promise(resolve=>finish=resolve)});try{
  e.q('[data-share-preview-check]').click();await tick();e.content().seo.shareImage=nextImage;e.publish();
  finish(response());await tick();await tick();assert.equal(e.q('[data-share-preview-result]').hidden,true);assert.equal(e.q('[data-share-preview-status]').textContent,'');
  assert.equal(e.q('[data-share-preview-state]').dataset.pending,'false');assert.equal(e.q('[data-share-preview-check]').disabled,false);
 }finally{e.close();}
});
check('Urdu labels, local paths and literal text render safely without changing existing settings',()=>{
 const initial=contentFixture();initial.seo.shareImage='assets/images/share-preview.jpg';initial.seo.title.ur='<img src=x onerror="alert(1)">';
 const e=boot({language:'ur',initial});try{
  assert.match(e.q('[data-share-preview-upload]').textContent,/پوسٹر/);assert.match(e.q('[data-share-preview-check]').textContent,/شائع/);
  assert.equal(e.q('[data-share-preview-field="title.ur"]').dir,'rtl');assert.equal(e.q('[data-share-preview-field="title.en"]').dir,'ltr');
  assert.equal(e.q('[data-share-preview-title]').textContent,initial.seo.title.ur);assert.equal(e.q('[data-share-preview-title] img'),null);
  assert.equal(e.q('[data-share-preview-image]').src,'https://example.test/assets/images/share-preview.jpg');assert.deepEqual(e.content(),initial);
 }finally{e.close();}
});
check('a same-site repository image is visible on the local HTTP preview without accepting HTTP external images',()=>{
 const initial=contentFixture();initial.seo.shareImage='assets/images/share-preview.jpg';
 const e=boot({initial,url:'http://localhost:8000/admin/index.html'});try{
  assert.equal(e.q('[data-share-preview-image]').src,'http://localhost:8000/assets/images/share-preview.jpg');assert.equal(e.q('[data-share-preview-image]').hidden,false);
  e.content().seo.shareImage='http://untrusted.example/poster.jpg';e.mount();assert.equal(e.q('[data-share-preview-image]').hidden,true);
 }finally{e.close();}
});
check('copy link reports real clipboard success or gives a selected link for manual copying',async()=>{
 let copied='';const e=boot({clipboard:{writeText:async value=>{copied=value;}}});try{
  e.q('[data-share-preview-copy]').click();await tick();assert.equal(copied,e.q('[data-share-preview-link]').value);assert.match(e.q('[data-share-preview-status]').textContent,/link copied/);
 }finally{e.close();}
 const denied=boot({clipboard:{writeText:async()=>{throw Error('Permission denied');}}});try{
  denied.q('[data-share-preview-copy]').click();await tick();const input=denied.q('[data-share-preview-result] input');assert.ok(input);assert.equal(input.value,denied.q('[data-share-preview-link]').value);assert.equal(input.selectionStart,0);assert.equal(input.selectionEnd,input.value.length);
  assert.match(denied.q('[data-share-preview-status]').textContent,/Copy or Ctrl\+C/);
 }finally{denied.close();}
});
check('a busy save blocks new upload and probe actions without replacing the selected image',async()=>{
 const e=boot();try{
  e.setBusy(true);e.choose();e.q('[data-share-preview-check]').click();await tick();assert.equal(e.uploadCalls(),0);assert.equal(e.fetchCalls.length,0);assert.equal(e.content().seo.shareImage,originalImage);
 }finally{e.close();}
});

check('published link rotates only on published changes, remains stable on reload and opens WhatsApp with that link',async()=>{
 const e=boot();try{
  const link=()=>e.q('[data-share-preview-link]').value;
  const old=link();assert.match(old,/^https:\/\/example\.test\/\?jsa_share_check=1&v=[0-9a-f]{16}$/);
  e.choose();await tick();await tick();assert.equal(link(),old);
  e.set('title.en','New title');assert.equal(link(),old);
  e.publish();const fresh=link();assert.notEqual(fresh,old);
  e.mount();assert.equal(link(),fresh);
  let opened;e.w.open=(...args)=>{opened=args;};
  e.q('[data-share-preview-whatsapp]').click();
  assert.equal(new URL(opened[0]).searchParams.get('text'),fresh);
  assert.equal(new URL(opened[0]).hostname,'wa.me');
  assert.equal(opened[2],'noopener,noreferrer');
  e.setPublished(null);e.mount();assert.equal(link(),'');assert.equal(e.q('[data-share-preview-copy]').disabled,true);assert.equal(e.q('[data-share-preview-whatsapp]').disabled,true);
 }finally{e.close();}
});
