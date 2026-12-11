/* Real Chromium integration for the global link-preview manager.
   Every browser request and every Edge Function fetch is fulfilled locally or
   blocked. Supabase authentication, database and storage use in-memory fixtures.
   This script never reaches or writes to the production site or database. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'..'),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'']}));
const root=path.resolve(__dirname,'..'),origin='https://share-preview.test';
const output=process.env.JSA_SCREENSHOT_DIR||path.resolve(root,'../share-preview-verification');
const placeholder=fs.readFileSync(path.join(root,'assets/images/gallery/property-1.png'));
const originalImage='https://images.example.test/published-original.png';
const copy=value=>JSON.parse(JSON.stringify(value));
const bi=(en,ur=en)=>({en,ur});
const recoveryOnly=process.env.JSA_SHARE_SURFACE==='recovery';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const setups=[
 {viewport:{width:1366,height:900},lang:'en',theme:'light',font:'modern'},
 {viewport:{width:390,height:844},lang:'en',theme:'dark',font:'modern'},
 {viewport:{width:390,height:844},lang:'ur',theme:'light',font:'classic'},
 {viewport:{width:360,height:640},lang:'ur',theme:'dark',font:'classic'}
];
const sdk=`(() => {
 function table(name){let action='select',payload,single=false;const filters={},q={};
  for(const method of ['select','order','limit','range','gte','lte','in'])q[method]=()=>q;
  q.eq=(key,value)=>{filters[key]=value;return q;};
  q.update=value=>{action='update';payload=value;return q;};
  q.insert=value=>{action='insert';payload=value;return q;};
  q.delete=()=>{action='delete';return q;};
  q.maybeSingle=q.single=()=>{single=true;return q;};
  q.then=(resolve,reject)=>window.__shareDatabase({name,action,payload,filters,single,seed:window.SITE_CONTENT}).then(resolve,reject);return q;
 }
 window.supabase={createClient:()=>({from:table,rpc:async()=>({data:[],error:null}),
  auth:{getSession:async()=>({data:{session:{mock:true}},error:null}),getUser:async()=>({data:{user:{id:window.JSA_CONFIG.adminId}},error:null}),onAuthStateChange:()=>{},signOut:async()=>({error:null})},
  storage:{from:bucket=>({
   upload:async(name,blob,options)=>{
    const bitmap=await createImageBitmap(blob),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
    const context=canvas.getContext('2d');context.drawImage(bitmap,0,0);
    const pixels=Object.fromEntries(Object.entries({padding:[10,315],top:[600,10],middle:[600,315],bottom:[600,620]}).map(([key,[x,y]])=>[key,[...context.getImageData(x,y,1,1).data]]));
    const result=await window.__shareStorage({operation:'upload',bucket,name,type:blob.type,size:blob.size,width:bitmap.width,height:bitmap.height,pixels,options,bytes:[...new Uint8Array(await blob.arrayBuffer())]});bitmap.close();return result;
   },
   remove:async paths=>window.__shareStorage({operation:'remove',bucket,paths}),
   list:async()=>({data:[],error:null}),
   getPublicUrl:name=>({data:{publicUrl:window.JSA_CONFIG.url+'/storage/v1/object/public/'+bucket+'/'+name}})
  })}
 })};
})();`;

async function localFile(route){
 const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
 const pathname=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname),file=path.resolve(root,'.'+pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'Not found'});
 return route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
}
async function readyAdmin(page){
 await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-admin-boot'));
 await page.locator('#workspace:not([hidden])').waitFor();
 assert.equal(await page.locator('link[data-admin-style]').count(),5,'All five styles registered with startup');
 assert.ok(await page.locator('link[data-admin-style]').evaluateAll(links=>links.every(link=>link.media==='all')),'All admin styles finished loading');
}
async function section(page,id){
 const button=page.locator('[data-section="'+id+'"]'),toggle=page.locator('#admin-menu-toggle');
 if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 await button.evaluate(el=>{el.closest('details').open=true;});await button.click();
 await page.waitForFunction(value=>history.state?.jsaAdminNavigation?.section===value,id);
 await page.waitForFunction(()=>!document.body.classList.contains('menu-open'));
}
async function noToast(page){await page.locator('#message').waitFor({state:'hidden',timeout:10000});}
async function geometry(page,label){
 const result=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1,controls:['#admin-back','#publish'].map(selector=>{
  const el=document.querySelector(selector),r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {selector,x:r.x,y:r.y,w:r.width,h:r.height,hit:el===hit||el.contains(hit)};
 }),image:{fit:getComputedStyle(document.querySelector('[data-share-preview-image]')).objectFit},text:[...document.querySelectorAll('[data-share-preview-field]')].map(el=>({name:el.dataset.sharePreviewField,dir:el.dir}))}));
 assert.equal(result.overflow,false,label+': no horizontal overflow');
 for(const r of result.controls){assert.ok(r.w>0&&r.h>0&&r.x>=-1&&r.x+r.w<=result.width+1&&r.y>=-1&&r.y+r.h<=result.height+1,label+': visible sticky '+JSON.stringify(r));assert.ok(r.hit,label+': actionable '+r.selector);}
 assert.equal(result.image.fit,'contain','Poster text remains uncropped');
 for(const field of result.text)assert.equal(field.dir,field.name.endsWith('.ur')?'rtl':'ltr');
 return result;
}
async function posterFile(page){
 // A portrait poster with identifiable top/bottom bars makes accidental crop
 // detectable after the actual browser canvas JPEG conversion.
 const data=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=900;const ctx=canvas.getContext('2d');
  ctx.fillStyle='#118833';ctx.fillRect(0,0,600,900);ctx.fillStyle='#ff0000';ctx.fillRect(0,0,600,80);ctx.fillStyle='#0000ff';ctx.fillRect(0,820,600,80);
  ctx.fillStyle='#ffffff';ctx.font='bold 40px sans-serif';ctx.fillText('FULL POSTER',130,180);return canvas.toDataURL('image/png').split(',')[1];
 });
 return {name:'portrait-preview-fixture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
}
async function check(page,state,mode='published'){
 state.probeMode=mode;const count=state.probes.length;
 await page.locator('[data-share-preview-check]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-share-preview-check]').disabled&&!!document.querySelector('[data-share-preview-status]').textContent);
 assert.equal(state.probes.length,count+1,'Check makes one explicit preview request');
 return page.locator('[data-share-preview-status]').textContent();
}
async function recoveryLayout(page,state,setup,label){
 await section(page,'properties');await page.locator('[data-add-property]').click();
 await page.locator('[data-property-field="caption.en"]').fill('Unpublished mobile recovery layout');
 await page.locator('#quick-save-draft').click();
 await page.waitForFunction(()=>Object.keys(localStorage).some(key=>key.startsWith('jsa-editor-recovery:v1:')));
 await page.reload();await readyAdmin(page);await page.locator('#draft-recovery:not([hidden])').waitFor();
 // Admin language is session UI state; select the target language again after
 // the deliberate reload before measuring the recovery notice layout.
 if(await page.locator('html').getAttribute('lang')!==setup.lang)await page.locator('#admin-language').click();
 if(await page.locator('html').getAttribute('data-admin-theme')!==setup.theme)await page.locator('#admin-theme').click();
 assert.equal(await page.locator('#editor').evaluate(el=>el.inert),true);assert.equal(await page.locator('[data-add-property]').isDisabled(),true);
 await page.locator('#editor-action-status:not([hidden])').waitFor();assert.equal(await page.locator('#review-saved-draft').isEnabled(),true);
 assert.equal(await page.locator('html').getAttribute('lang'),setup.lang);assert.equal(await page.locator('html').getAttribute('data-admin-theme'),setup.theme);
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 const layout=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1,controls:['#editor-action-status','#review-saved-draft'].map(selector=>{
  const el=document.querySelector(selector),rect=el.getBoundingClientRect(),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
  return {selector,x:rect.x,y:rect.y,w:rect.width,h:rect.height,hit:el===hit||el.contains(hit)};
 })}));
 assert.equal(layout.overflow,false,'Recovery notice has no horizontal overflow');
 for(const box of layout.controls){assert.ok(box.w>0&&box.h>0&&box.x>=-1&&box.x+box.w<=layout.width+1&&box.y>=-1&&box.y+box.h<=layout.height+1,'Sticky recovery control visible: '+JSON.stringify(box));assert.ok(box.hit,'Sticky recovery control not obscured: '+box.selector);}
 await page.locator('#review-saved-draft').click();await page.waitForFunction(()=>document.activeElement.id==='draft-recovery');
 await noToast(page);await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Review action preserves narrow layout');
 await page.screenshot({path:path.join(output,'admin-recovery-notice-'+label+'.png'),fullPage:false});
 assert.equal(state.writes.length,0,'Layout check never publishes the local draft');
 return {label,layout,disabledAdd:true,reviewEnabled:true,reviewFocus:'draft-recovery',databaseWrites:state.writes.length};
}

(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const {default:edge}=await import(pathToFileURL(path.join(root,'netlify/edge-functions/share-preview.js')).href);
 const originalFetch=global.fetch;let edgeState=null;const edgeRequests=[];
 global.fetch=async(url,options)=>{
  assert.ok(edgeState,'Unexpected network call outside controlled Edge fixture');
  const parsed=new URL(url);assert.equal(parsed.pathname,'/rest/v1/jsa_content');assert.equal(parsed.origin,global.JSA_CONFIG.url);
  assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  edgeRequests.push({url:String(url),cache:options.cache});
  if(edgeState.probeMode==='fallback')throw Error('Controlled backend unavailable');
  const content=edgeState.record.content;
  const row={seo:copy(content.seo),brand:copy(content.brand),language:content.appearance?.defaultLanguage,controls:copy(content.featureControls||{}),updated_at:edgeState.record.updated_at};
  if(edgeState.probeMode==='mismatch')row.seo.shareImage=originalImage;
  return new Response(JSON.stringify([row]),{headers:{'content-type':'application/json'}});
 };
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.JSA_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const errors=[],results=[];let lastPage;
 try{
  for(const setup of recoveryOnly?[
   {viewport:{width:390,height:844},lang:'en',theme:'light',font:'modern'},
   {viewport:{width:360,height:640},lang:'ur',theme:'dark',font:'classic'}
  ]:setups){
   const label=setup.viewport.width+'x'+setup.viewport.height+'-'+setup.lang+'-'+setup.theme;
   const context=await browser.newContext({viewport:setup.viewport,acceptDownloads:true});
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   const page=await context.newPage();lastPage=page;page.setDefaultTimeout(16000);page.on('pageerror',error=>errors.push(label+': '+error.message));page.on('dialog',dialog=>dialog.accept());
   const state={record:null,writes:[],uploads:[],removals:[],probes:[],blocked:[],probeMode:'published',uploadFail:false};
   await page.exposeBinding('__shareDatabase',async(_,request)=>{
    if(!state.record){const content=copy(request.seed);content.gallery=[];content.advertisements=[];if(content.profileGallery)content.profileGallery.posts=[];
     content.seo={title:bi('Published Joyia title','شائع شدہ جوئیہ کا عنوان'),description:bi('Published property description','پراپرٹی کی شائع شدہ تفصیل'),shareImage:originalImage};
     content.appearance={...(content.appearance||{}),defaultLanguage:'en',defaultTheme:'light'};
     state.record={content,updated_at:'2026-12-11T10:00:00.000Z'};
    }
    if(request.name!=='jsa_content')return {data:[],error:null};
    if(request.action==='select')return {data:copy(request.single?state.record:[state.record]),error:null};
    assert.equal(request.action,'update','The preview flow only updates existing published content');
    if(request.filters.updated_at!==state.record.updated_at)return {data:[],error:null};
    const stamp=new Date(Date.UTC(2026,11,11,11,0,state.writes.length+1)).toISOString();state.record={content:copy(request.payload.content),updated_at:stamp};state.writes.push(copy(state.record));return {data:[{updated_at:stamp}],error:null};
   });
   await page.exposeBinding('__shareStorage',async(_,request)=>{
    if(request.operation==='remove'){state.removals.push(copy(request));return {error:null};}
    if(state.uploadFail)return {error:{message:'Controlled upload failure'}};
    state.uploads.push(request);return {error:null};
   });
   await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname.endsWith('/assets/vendor/supabase.js'))return route.fulfill({contentType:'text/javascript',body:sdk});
    if(url.origin!==origin){
     if(url.pathname.includes('/storage/')){const stored=state.uploads.find(item=>url.pathname.endsWith('/'+item.name));return route.fulfill({contentType:stored?'image/jpeg':'image/png',body:stored?Buffer.from(stored.bytes):placeholder});}
     if(url.href===originalImage)return route.fulfill({contentType:'image/png',body:placeholder});
     if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:'[]'});
     state.blocked.push(url.origin+url.pathname);return route.abort();
    }
    if(url.searchParams.get('jsa_share_check')==='1'){
     state.probes.push({url:url.href,mode:state.probeMode});
     if(state.probeMode==='error')return route.fulfill({status:503,contentType:'text/html',body:'Controlled service error'});
     const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
     if(state.probeMode==='missing')return route.fulfill({contentType:'text/html',body:source});
     edgeState=state;
     try{
      const result=await edge(new Request(url.href,{headers:{Accept:'text/html'}}),{next:async()=>new Response(source,{headers:{'content-type':'text/html'}})});
      const body=await result.text(),headers=Object.fromEntries(result.headers);state.probes.at(-1).header=headers['x-jsa-share-preview'];state.probes.at(-1).body=body;
      return route.fulfill({status:result.status,headers,body});
     }finally{edgeState=null;}
    }
    return localFile(route);
   });
   await page.goto(origin+'/admin/index.html');await readyAdmin(page);
   if(setup.lang==='ur')await page.locator('#admin-language').click();
   if(setup.theme==='dark')await page.locator('#admin-theme').click();
   await page.locator('#display-settings>summary').click();await page.locator('#admin-font').selectOption(setup.font);await page.locator('#display-settings>summary').click();
   if(recoveryOnly){results.push(await recoveryLayout(page,state,setup,label));await context.close();console.log('PASS recovery layout '+label);continue;}
   await section(page,'seo');await page.locator('[data-share-preview-admin]').waitFor();
   assert.equal(await page.locator('[data-share-preview-state]').getAttribute('data-pending'),'false');
   assert.equal(await page.locator('[data-share-preview-text-settings]').evaluate(el=>el.open),false,'Secondary title settings start collapsed');
   assert.equal(state.probes.length,0,'Opening the editor does not trigger an Edge read');
   const previousLink=await page.locator('[data-share-preview-link]').inputValue();
   const file=await posterFile(page);await page.locator('[data-share-preview-file]').setInputFiles(file);
   await page.waitForFunction(()=>document.querySelector('[data-share-preview-state]').dataset.pending==='true'&&!document.querySelector('[data-share-preview-upload]').disabled);
   assert.equal(await page.locator('[data-share-preview-link]').inputValue(),previousLink);
   assert.equal(state.uploads.length,1);const uploaded=state.uploads[0],newUrl=await page.locator('[data-share-preview-image]').getAttribute('src');
   assert.match(uploaded.name,/^images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i);
   assert.equal(uploaded.type,'image/jpeg');assert.equal(uploaded.width,1200);assert.equal(uploaded.height,630);assert.equal(uploaded.options.upsert,false);assert.equal(uploaded.options.cacheControl,'31536000');assert.deepEqual(uploaded.bytes.slice(0,2),[255,216]);
   assert.ok(uploaded.pixels.top[0]>245&&uploaded.pixels.top[1]<10,'Full top edge survives conversion');assert.ok(uploaded.pixels.bottom[2]>245&&uploaded.pixels.bottom[0]<10,'Full bottom edge survives conversion');
   assert.ok(uploaded.pixels.padding.slice(0,3).every((value,index)=>Math.abs(value-[246,243,236][index])<5),'Portrait padding is neutral, not cropped');
   assert.equal(state.writes.length,0,'Upload is not Publish');assert.equal(state.record.content.seo.shareImage,originalImage);assert.equal(state.probes.length,0);
   await page.locator('[data-share-preview-text-settings]>summary').click();
   const titleEn='Joyia & '+('LongTitle'.repeat(19)),titleUr='جوئیہ اسٹیٹ ایڈوائزر — جائیداد، مکانات اور زرعی زمین کی مکمل معلومات';
   await page.locator('[data-share-preview-field="title.en"]').fill(titleEn);await page.locator('[data-share-preview-field="title.ur"]').fill(titleUr);
   await page.locator('[data-share-preview-field="description.en"]').fill('A complete poster & property preview. <This stays plain text>.');
   await page.locator('[data-share-preview-field="description.ur"]').fill('مکمل پوسٹر، درست تفصیل اور رابطے کے لیے جوئیہ اسٹیٹ ایڈوائزر۔');
   assert.equal(await page.locator('[data-share-preview-title]').textContent(),setup.lang==='ur'?titleUr:titleEn);assert.equal(state.writes.length,0);
   await noToast(page);await page.locator('[data-share-preview-image]').scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
   const draftGeometry=await geometry(page,label+' draft');await page.screenshot({path:path.join(output,'share-preview-draft-'+label+'.png'),fullPage:false});
   await page.locator('[data-share-preview-field="description.ur"]').scrollIntoViewIfNeeded();await geometry(page,label+' lower fields');
   await section(page,'overview');await section(page,'seo');
   assert.equal(await page.locator('[data-share-preview-image]').getAttribute('src'),newUrl,'Section changes keep the local poster');assert.equal(await page.locator('[data-share-preview-state]').getAttribute('data-pending'),'true');assert.equal(state.writes.length,0);
   await check(page,state);assert.equal(await page.locator('[data-share-preview-status]').getAttribute('data-error'),'false');
   assert.equal(await page.locator('.share-preview-published-image').getAttribute('src'),originalImage,'Explicit check still displays the published poster, not pending upload');
   assert.equal(await page.locator('[data-share-preview-image]').getAttribute('src'),newUrl);assert.equal(await page.locator('[data-share-preview-state]').getAttribute('data-pending'),'true');
   await noToast(page);await geometry(page,label+' publish controls at check panel');
   await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#change-state').dataset.state==='saved'&&!document.querySelector('#publish').disabled);
   assert.equal(state.writes.length,1);assert.equal(state.record.content.seo.shareImage,newUrl);assert.equal(state.record.content.seo.shareImageWidth,1200);assert.equal(state.record.content.seo.shareImageHeight,630);assert.equal(state.record.content.seo.shareImageType,'image/jpeg');
   assert.equal(state.record.content.seo.title.en,titleEn);assert.equal(state.record.content.seo.title.ur,titleUr);assert.equal(await page.locator('[data-share-preview-state]').getAttribute('data-pending'),'false');assert.equal(await page.locator('[data-share-preview-result]').isVisible(),false,'Publish clears a previous check result');
   await check(page,state);assert.equal(await page.locator('[data-share-preview-status]').getAttribute('data-error'),'false');assert.equal(await page.locator('.share-preview-published-image').getAttribute('src'),newUrl);assert.equal(await page.locator('.share-preview-published-title').textContent(),titleEn);
   assert.equal(state.probes.at(-1).header,'published');assert.ok(state.probes.at(-1).body.includes(newUrl),'Actual Edge handler serves the new URL in initial HTML');
   const freshLink=await page.locator('[data-share-preview-link]').inputValue();assert.notEqual(freshLink,previousLink);
   assert.match(freshLink,/\?jsa_share_check=1&v=[0-9a-f]{16}$/);
   await page.locator('[data-share-preview-copy]').click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),freshLink);
   await noToast(page);await page.locator('[data-share-preview-result]').scrollIntoViewIfNeeded();await geometry(page,label+' published');await page.screenshot({path:path.join(output,'share-preview-published-'+label+'.png'),fullPage:false});
   if(setup.viewport.width===1366){
    for(const mode of ['missing','fallback','error','mismatch']){
     await check(page,state,mode);assert.equal(await page.locator('[data-share-preview-status]').getAttribute('data-error'),'true',mode+' does not falsely verify published artwork');
     assert.equal(await page.locator('[data-share-preview-result]').isVisible(),mode==='mismatch');assert.equal(state.writes.length,1);
    }
    state.uploadFail=true;await page.locator('[data-share-preview-file]').setInputFiles(file);await page.waitForFunction(()=>!document.querySelector('[data-share-preview-upload]').disabled&&document.querySelector('[data-share-preview-status]').dataset.error==='true');
    assert.equal(await page.locator('[data-share-preview-image]').getAttribute('src'),newUrl,'Failed upload preserves the selected image');assert.equal(await page.locator('[data-share-preview-state]').getAttribute('data-pending'),'false');assert.equal(state.writes.length,1);state.uploadFail=false;
    await page.locator('[data-share-preview-file]').setInputFiles(file);await page.waitForFunction(()=>document.querySelector('[data-share-preview-state]').dataset.pending==='true'&&!document.querySelector('[data-share-preview-upload]').disabled);
    assert.equal(state.uploads.length,2);assert.notEqual(state.uploads[1].name,uploaded.name,'Reupload receives a new URL');assert.equal(state.writes.length,1);
    assert.equal(state.removals.length,0,'Published poster is retained until replacement has been published');
    await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#change-state').dataset.state==='saved'&&!document.querySelector('#publish').disabled);
    assert.equal(state.writes.length,2);assert.equal(state.removals.length,1);assert.deepEqual(state.removals[0].paths,[uploaded.name],'Only the replaced, now-unreferenced fixture image is cleaned up');
   }
   results.push({label,font:setup.font,upload:{width:uploaded.width,height:uploaded.height,type:uploaded.type,bytes:uploaded.size,fullTopAndBottom:true},databaseWrites:state.writes.length,explicitChecks:state.probes.length,geometry:draftGeometry,blockedOrigins:[...new Set(state.blocked)],browserErrors:errors.filter(error=>error.startsWith(label))});
   await context.close();console.log('PASS '+label);
  }
  assert.deepEqual(errors,[],'No browser runtime errors');
  fs.writeFileSync(path.join(output,recoveryOnly?'admin-recovery-layout-results.json':'share-preview-browser-results.json'),JSON.stringify({status:'passed',productionRequests:0,edgeRequests:edgeRequests.length,edgeHandlerUsed:!recoveryOnly,scenarios:results},null,2));
  console.log((recoveryOnly?'Recovery layout':'Share-preview browser integration')+': '+results.length+' scenarios passed; all requests fulfilled locally or blocked.');
 }catch(error){
  if(lastPage&&!lastPage.isClosed()){const name=recoveryOnly?'admin-recovery-layout-failure':'share-preview-failure';await lastPage.screenshot({path:path.join(output,name+'.png'),fullPage:false}).catch(()=>{});fs.writeFileSync(path.join(output,name+'.txt'),String(error.stack)+'\nBrowser errors: '+JSON.stringify(errors));}
  throw error;
 }finally{global.fetch=originalFetch;await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
