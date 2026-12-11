/* Real Chromium coverage for manual references and exact public reference search.
   Authentication, content, storage and RPC requests are local fixtures only.
   No production database, account, storage or website receives a request. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'..'),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'']}));
const root=path.resolve(__dirname,'..'),origin='https://manual-reference.test';
const output=process.env.JSA_SCREENSHOT_DIR||path.resolve(root,'../manual-reference-verification');
const image=fs.readFileSync(path.join(root,'assets/images/gallery/property-1.png'));
const copy=value=>JSON.parse(JSON.stringify(value));
const bi=(en,ur=en)=>({en,ur});
const existingUid='b45d918c-fd6e-4c40-8e82-07f6f1775a62';
const publicUids=['834ea7b9-d0a2-47b5-aa39-44e8a125389a','8f5f54bd-9781-4cd3-858b-915cb597e090','47ff34e8-5bfc-442b-b741-503b7f80e824','d995d148-6c25-4fdf-bc0a-659da35f6847'];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const longReference='P'.repeat(40);
const longOnly=process.env.JSA_REFERENCE_SURFACE==='long';
const setups=[
 {viewport:{width:1366,height:900},lang:'en',theme:'light',raw:'۰۰۱',reference:'001'},
 {viewport:{width:390,height:844},lang:'en',theme:'dark',raw:' pump ۰۰۱ ',reference:'PUMP-001'},
 {viewport:{width:390,height:844},lang:'ur',theme:'light',raw:' pump ۰۰۱ ',reference:'PUMP-001'},
 {viewport:{width:360,height:640},lang:'ur',theme:'dark',raw:'۰۰۱',reference:'001'}
];
const sdk=`(() => {
 function table(name){let action='select',payload,single=false;const filters={},q={};
  for(const method of ['select','order','limit','range','gte','lte','in'])q[method]=()=>q;
  q.eq=(key,value)=>{filters[key]=value;return q;};
  q.update=value=>{action='update';payload=value;return q;};
  q.insert=value=>{action='insert';payload=value;return q;};
  q.delete=()=>{action='delete';return q;};
  q.maybeSingle=q.single=()=>{single=true;return q;};
  q.then=(resolve,reject)=>window.__referenceDatabase({name,action,payload,filters,single,seed:window.SITE_CONTENT}).then(resolve,reject);return q;
 }
 window.supabase={createClient:()=>({from:table,rpc:async()=>({data:[],error:null}),
  auth:{getSession:async()=>({data:{session:{mock:true}},error:null}),getUser:async()=>({data:{user:{id:window.JSA_CONFIG.adminId}},error:null}),onAuthStateChange:()=>{},signOut:async()=>({error:null})},
  storage:{from:bucket=>({upload:async()=>({error:null}),remove:async()=>({error:null}),list:async()=>({data:[],error:null}),getPublicUrl:name=>({data:{publicUrl:window.JSA_CONFIG.url+'/storage/v1/object/public/'+bucket+'/'+name}})})}
 })};
})();`;

async function localFile(route){
 const url=new URL(route.request().url());
 if(url.origin!==origin)return route.abort();
 const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
 return route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
}
function property(id,uid,extra={}){return {id,uid,caption:bi('Listing '+id,'پراپرٹی '+id),category:'plots',area:bi('Pattoki','پتوکی'),location:{province:'Punjab',city:'Pattoki',locality:bi('Main Road','مین روڈ')},pricePkr:2500000,landArea:5,landUnit:'marla',marlaSqft:272.25,transaction:'sale',status:'available',updated:'2026-12-11',photos:['assets/images/gallery/property-1.png'],...extra};}
function publicContent(){
 const context={window:{},console,URL};vm.createContext(context);
 for(const name of ['site-content','feature-controls','public-theme','property-details','category-model','content-model'])vm.runInContext(fs.readFileSync(path.join(root,'assets/js/'+name+'.js'),'utf8'),context);
 const C=context.window.JSA_MODEL.normalize(context.window.SITE_CONTENT);
 C.gallery=[property('001',publicUids[0]),property('PUMP-001',publicUids[1]),property('PUMP-002',publicUids[2],{status:'sold'}),property('HIDDEN-001',publicUids[3],{visible:false})];
 C.advertisements=[];C.profileGallery.posts=[];C.propertySettings.nextReference=6;
 C.appearance.defaultLanguage='en';C.appearance.defaultTheme='light';
 return context.window.JSA_MODEL.validate(context.window.JSA_MODEL.normalize(C));
}
async function readyAdmin(page){await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-admin-boot'));await page.locator('#workspace:not([hidden])').waitFor();}
async function section(page,id){
 const button=page.locator('[data-section="'+id+'"]');
 const toggle=page.locator('#admin-menu-toggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 await button.evaluate(el=>{el.closest('details').open=true;});await button.click();
 await page.waitForFunction(value=>history.state?.jsaAdminNavigation?.section===value,id);
 await page.waitForFunction(()=>!document.body.classList.contains('menu-open'));
}
async function recovery(page){
 await page.locator('#quick-save-draft').click();
 return page.evaluate(()=>{const key=Object.keys(localStorage).find(name=>name.startsWith('jsa-editor-recovery:v1:'));return key?JSON.parse(localStorage.getItem(key)):null;});
}
async function completeAdmin(page,title){
 await page.locator('.property-steps button').nth(0).click();
 await page.locator('[data-property-field="caption.en"]').fill(title);
 await page.locator('.property-steps button').nth(1).click();
 await page.locator('[data-property-field="location.city"]').fill('Pattoki');
 await page.locator('.property-steps button').nth(3).click();
 await page.locator('[data-property-field="photos"]').setInputFiles({name:'manual-reference-poster.png',mimeType:'image/png',buffer:image});
 await page.locator('.property-photo-card').waitFor();
 await page.waitForFunction(()=>!document.querySelector('[data-apply-draft="property"]').disabled);
}
async function adminGeometry(page,label){
 const result=await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1,controls:['#admin-back','#quick-save-draft','#quick-apply-draft','#publish'].map(selector=>{const el=document.querySelector(selector),r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {selector,x:r.x,y:r.y,w:r.width,h:r.height,hit:el===hit||el.contains(hit)};})}));
 assert.equal(result.overflow,false,label+': no horizontal overflow');
 for(const r of result.controls){assert.ok(r.w>0&&r.h>0&&r.x>=-1&&r.x+r.w<=result.width+1&&r.y>=-1&&r.y+r.h<=result.height+1,label+': visible '+JSON.stringify(r));assert.ok(r.hit,label+': actionable '+r.selector);}
}

(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.JSA_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const errors=[],contexts=[],results=[];let lastPage;
 try{
  for(const setup of (process.env.JSA_REFERENCE_SURFACE==='public'?[]:longOnly?[{viewport:{width:360,height:640},lang:'ur',theme:'dark',raw:longReference,reference:longReference}]:setups)){
   const label=setup.viewport.width+'x'+setup.viewport.height+'-'+setup.lang+'-'+setup.theme+(longOnly?'-long':'');
   const context=await browser.newContext({viewport:setup.viewport,acceptDownloads:true});contexts.push(context);
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   const page=await context.newPage();lastPage=page;page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(label+': '+e.message));page.on('dialog',dialog=>dialog.accept());
   const state={record:null,writes:[]};
   await page.exposeBinding('__referenceDatabase',async(_,request)=>{
    if(!state.record){const content=copy(request.seed);content.gallery=[property('JEA-001',existingUid)];content.advertisements=[];content.propertySettings={...(content.propertySettings||{}),nextReference:6};if(content.profileGallery)content.profileGallery.posts=[];state.record={content,updated_at:'2026-12-11T10:00:00.000Z'};}
    if(request.name!=='jsa_content')return {data:[],error:null};
    if(request.action==='select')return {data:copy(request.single?state.record:[state.record]),error:null};
    assert.ok(['insert','update'].includes(request.action),'No deletion during manual reference flow');
    if(request.action==='update'&&request.filters.updated_at!==state.record.updated_at)return {data:[],error:null};
    const stamp=new Date(Date.UTC(2026,11,11,11,0,state.writes.length+1)).toISOString();
    state.record={content:copy(request.payload.content),updated_at:stamp};state.writes.push(copy(state.record));return {data:[{updated_at:stamp}],error:null};
   });
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname.endsWith('/assets/vendor/supabase.js'))return route.fulfill({contentType:'text/javascript',body:sdk});
    if(url.origin!==origin){if(url.pathname.includes('/storage/'))return route.fulfill({contentType:'image/png',body:image});if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:'[]'});return route.abort();}
    return localFile(route);
   });
   await page.goto(origin+'/admin/index.html');await readyAdmin(page);const oldContentBackup=copy(state.record.content);
   if(setup.lang==='ur')await page.locator('#admin-language').click();
   if(setup.theme==='dark')await page.locator('#admin-theme').click();
   await section(page,'properties');await page.locator('.property-toolbar .primary').click();
   const ref=page.locator('[data-property-field="id"]');await ref.waitFor();
   assert.equal(await ref.getAttribute('dir'),'ltr');assert.equal(await ref.evaluate(el=>el.readOnly),false);
   await ref.fill('jea ۰۰۱');await page.locator('[data-property-field="caption.en"]').click();
   assert.equal(await ref.inputValue(),'JEA-001');assert.equal(await ref.getAttribute('aria-invalid'),'true');
   const title='Manual reference '+label;await completeAdmin(page,title);
   await page.locator('#quick-apply-draft').click();await page.locator('.property-validation-summary').waitFor();
   let saved=await recovery(page);
   assert.equal(saved.content.gallery.length,1,'Duplicate cannot enter applied listings');assert.equal(saved.content.propertySettings.nextReference,6,'Duplicate cannot advance sequence');assert.equal(state.writes.length,0);
   await page.locator('.property-steps button').nth(0).click();await ref.fill(setup.raw);
   await page.locator('[data-property-field="caption.en"]').click();
   assert.equal(await ref.inputValue(),setup.reference);assert.equal(await ref.getAttribute('aria-invalid'),'false');
   saved=await recovery(page);const selected=saved.properties.drafts.find(d=>d.key===saved.properties.selectedKey),draftUid=selected.property.uid;
   assert.equal(selected.property.id,setup.reference);assert.equal(selected.property.caption.en,title);assert.equal(saved.content.propertySettings.nextReference,6);assert.equal(state.writes.length,0);
   await page.locator('#message').waitFor({state:'hidden',timeout:8000});await ref.evaluate(el=>el.scrollIntoView({block:'center'}));await page.evaluate(()=>document.fonts.ready);await adminGeometry(page,label+' draft');
   await page.screenshot({path:path.join(output,'admin-reference-draft-'+label+'.png'),fullPage:false});
   await page.reload();await readyAdmin(page);await page.locator('#draft-recovery:not([hidden])').waitFor();
   const restore=page.locator('#draft-recovery button.primary');assert.equal(await restore.count(),1);await restore.click();await section(page,'properties');if(!(await ref.isVisible()))await page.locator('.property-summary-row').filter({hasText:title}).click();await ref.waitFor();
   assert.equal(await ref.inputValue(),setup.reference,'Manual reference survives explicit draft recovery');assert.equal(await page.locator('[data-property-field="caption.en"]').inputValue(),title);
   await page.locator('#quick-apply-draft').click();await page.waitForFunction(()=>!history.state?.jsaAdminNavigation?.view?.editorKey);
   assert.equal(state.writes.length,0,'Apply does not publish');
   await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#change-state').dataset.state==='saved');
   assert.equal(state.writes.length,1);const published=state.record.content.gallery.find(p=>p.id===setup.reference);assert.ok(published);assert.equal(published.uid,draftUid);assert.equal(state.record.content.propertySettings.nextReference,6);
   await page.locator('.property-summary-row').filter({hasText:title}).click();await ref.waitFor();assert.equal(await ref.evaluate(el=>el.readOnly),true,'Applied references stay stable');
   assert.equal(await ref.inputValue(),setup.reference);await page.locator('.property-reference-copy').click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),setup.reference);
   await page.locator('.property-editor-back').click();
   const adminSearch=page.locator('.property-list-filters input[type="search"]');await adminSearch.fill('jea001');assert.equal(await page.locator('.property-summary-row').count(),1);assert.match(await page.locator('.property-summary-row').textContent(),/JEA-001/);
   if(setup.reference==='PUMP-001'){await adminSearch.fill('pump ۰۰۱');assert.equal(await page.locator('.property-summary-row').count(),1);assert.match(await page.locator('.property-summary-row').textContent(),/PUMP-001/);}
   if(longOnly){await adminSearch.fill(longReference);assert.equal(await page.locator('.property-summary-row').count(),1);await page.locator('.property-summary-row').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Long admin list reference does not overflow');await page.screenshot({path:path.join(output,'admin-reference-list-'+label+'.png'),fullPage:false});}
   if(setup.viewport.width===1366){
    await adminSearch.fill('');await page.locator('.property-summary-row').filter({hasText:title}).click();
    await page.locator('.property-steps button').nth(4).click();
    await page.getByRole('button',{name:'Remove listing from website',exact:true}).click();
    assert.ok(state.record.content.gallery.some(p=>p.id===setup.reference),'Removal is still pending until Publish');
    await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#change-state').dataset.state==='saved');
    assert.equal(state.record.content.gallery.some(p=>p.id===setup.reference),false);
    await section(page,'backup');
    const restoreCard=page.locator('.card').filter({has:page.getByRole('heading',{name:'Restore public content',exact:true})});
    await restoreCard.locator('input[type="file"]').setInputFiles({name:'older-content-before-manual-reference.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,content:oldContentBackup}))});
    await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('Backup loaded.')&&!document.querySelector('#publish').disabled);
    await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#change-state').dataset.state==='saved');
    assert.equal(state.record.content.gallery.some(p=>p.id===setup.reference),false,'Old backup does not reintroduce the deleted listing');
    await section(page,'properties');await page.locator('.property-toolbar .primary').click();await ref.fill(setup.reference);await page.locator('[data-property-field="caption.en"]').click();
    assert.equal(await ref.getAttribute('aria-invalid'),'true','A deleted published reference stays reserved');
    saved=await recovery(page);assert.equal(saved.content.gallery.length,1);assert.equal(state.writes.length,3,'Old backup restore preserves the reservation and attempted reuse cannot publish');
   }
   results.push({surface:'admin',...setup,passed:true});console.log('PASS admin:',label,'unique manual reference, draft recovery, Apply/Publish, stable UID, copy, normalized search and sticky actions');
   await context.close();
  }

  for(const setup of (['admin','long'].includes(process.env.JSA_REFERENCE_SURFACE)?[]:setups)){
   const label=setup.viewport.width+'x'+setup.viewport.height+'-'+setup.lang+'-'+setup.theme+(longOnly?'-long':'');
   const context=await browser.newContext({viewport:setup.viewport});contexts.push(context);const page=await context.newPage();lastPage=page;page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(label+': '+e.message));
   let C=publicContent();const rpcCalls=[];
   await context.addInitScript(({lang,theme})=>{localStorage.setItem('joyia-language',lang);localStorage.setItem('joyia-theme',theme);},{lang:setup.lang,theme:setup.theme});
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:JSON.stringify([{content:C,updated_at:'2026-12-11T11:00:00Z'}])});
    if(url.pathname.startsWith('/rest/v1/rpc/')){rpcCalls.push({name:url.pathname.split('/').at(-1),body:route.request().postDataJSON()});let result=true;if(url.pathname.endsWith('jsa_public_reviews')||url.pathname.endsWith('jsa_property_like_state'))result=[];return route.fulfill({contentType:'application/json',body:JSON.stringify(result)});}
    return localFile(route);
   });
   await page.goto(origin+'/gallery.html');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
   assert.equal(await page.locator('#gallery figure').count(),3,'Hidden listing never appears');assert.equal(await page.locator('#property-search-panel').isVisible(),false,'Search starts collapsed');
   await page.locator('#toggle-property-search').click();const ref=page.locator('[data-filter="reference"]');await ref.waitFor();
   const openSearch=async()=>{if(!(await page.locator('#property-search-panel').isVisible()))await page.locator('#toggle-property-search').click();};
   const setRef=async value=>{await openSearch();await ref.fill(value);};
   const submit=async()=>{await page.locator('#property-search button[type="submit"]').click();};
   await setRef('۰۰۱');await submit();assert.equal(await page.locator('#gallery figure').count(),1);assert.equal(await page.locator('#gallery .photo-open').getAttribute('data-property-id'),publicUids[0],'Exact numeric reference does not match PUMP-001');
   for(const variant of ['PUMP-001','pump001','pump ۰۰۱']){await setRef(variant);await submit();assert.equal(await page.locator('#gallery figure').count(),1);assert.equal(await page.locator('#gallery .photo-open').getAttribute('data-property-id'),publicUids[1]);}
   await page.locator('#language').click();assert.equal(await ref.evaluate(el=>JSA_PROPERTY_DETAILS.referenceKey(el.value)),'PUMP001');assert.equal(await page.locator('#gallery figure').count(),1,'Language switch keeps exact reference filter');
   await page.locator('#language').click();
   await page.locator('#gallery .property-details-button').click();await page.waitForFunction(()=>document.querySelector('#lightbox').open);
   const wa=new URL(await page.locator('#photo-whatsapp').getAttribute('href')).searchParams.get('text');assert.ok(wa.includes('[ID: PUMP-001]'));assert.ok(wa.includes('property='+publicUids[1]));
   await page.locator('#close-photo').click();await page.waitForFunction(()=>!document.querySelector('#lightbox').open&&!new URL(location.href).searchParams.has('property'));assert.equal(await ref.evaluate(el=>JSA_PROPERTY_DETAILS.referenceKey(el.value)),'PUMP001','Closing a property preserves exact reference');
   await page.evaluate(()=>document.fonts.ready);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await openSearch();await ref.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'public-reference-search-'+label+'.png'),fullPage:false});
   await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');if(!(await page.locator('#property-search-panel').isVisible()))await page.locator('#toggle-property-search').click();
   assert.equal(await ref.evaluate(el=>JSA_PROPERTY_DETAILS.referenceKey(el.value)),'PUMP001','Exact reference survives URL reload');
   await setRef('');await page.locator('#search-query').fill('pump001');await submit();assert.equal(await page.locator('#gallery figure').count(),1,'Keyword reference variant also works');
   await openSearch();await page.locator('#search-query').fill('');await setRef('PUMP-002');await page.locator('#search-status').selectOption('available');await submit();assert.equal(await page.locator('#gallery figure').count(),0,'Exact reference respects status filter');
   await openSearch();await page.locator('#search-status').selectOption('sold');await submit();assert.equal(await page.locator('#gallery figure').count(),1);
   await setRef('HIDDEN-001');await page.locator('#search-status').selectOption('all');await submit();assert.equal(await page.locator('#gallery figure').count(),0,'Exact reference cannot disclose hidden property');
   await openSearch();await page.locator('#property-search button[type="reset"]').click();assert.equal(await ref.inputValue(),'');assert.equal(new URL(page.url()).searchParams.has('reference'),false);assert.equal(await page.locator('#gallery figure').count(),3,'Clear filters removes exact reference and status');
   C=copy(C);C.featureControls={...C.featureControls,soldProperties:false};
   await page.goto(origin+'/gallery.html?property=PUMP-002');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');assert.equal(await page.locator('#lightbox').evaluate(el=>el.open),false);assert.equal(await page.locator('#property-link-notice').isVisible(),true,'Hidden sold feature blocks direct custom reference');
   results.push({surface:'public',...setup,passed:true});console.log('PASS public:',label,'exact and flexible reference search, URL recovery, chosen WhatsApp reference, UUID links, status/visibility protection and readable layout');
   await context.close();
  }
  if(longOnly){
   const context=await browser.newContext({viewport:{width:360,height:640}});const page=await context.newPage();lastPage=page;page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push('long public: '+e.message));
   const C=publicContent(),uid='e58ad9c8-eef9-45f3-88c0-85934ef09969';C.gallery=[property(longReference,uid,{caption:bi('Maximum reference listing','لمبا حوالہ نمبر')})];
   await context.addInitScript(()=>{localStorage.setItem('joyia-language','ur');localStorage.setItem('joyia-theme','dark');});
   await page.route('**/*',async route=>{const url=new URL(route.request().url());if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:JSON.stringify([{content:C,updated_at:'2026-12-11T11:00:00Z'}])});if(url.pathname.startsWith('/rest/v1/rpc/'))return route.fulfill({contentType:'application/json',body:'[]'});return localFile(route);});
   await page.goto(origin+'/gallery.html');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');assert.equal(await page.locator('#gallery figure').count(),1);await page.locator('#gallery .property-reference').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Long card reference does not overflow');
   await page.screenshot({path:path.join(output,'public-long-reference-card-360-ur-dark.png'),fullPage:false});
   await page.locator('#gallery .property-details-button').click();await page.waitForFunction(()=>document.querySelector('#lightbox').open);
   const fact=page.locator('#photo-details dd').filter({hasText:longReference});await fact.waitFor();await fact.scrollIntoViewIfNeeded();
   const geometry=await page.evaluate(()=>{const dialog=document.querySelector('#lightbox'),r=dialog.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+1,dialogOverflow:dialog.scrollWidth>dialog.clientWidth+1,x:r.x,right:r.right,width:innerWidth};});
   assert.equal(geometry.overflow,false,'Long reference viewer does not widen page');assert.equal(geometry.dialogOverflow,false,'Long reference facts wrap within modal');assert.ok(geometry.x>=-1&&geometry.right<=geometry.width+1);
   await page.screenshot({path:path.join(output,'public-long-reference-viewer-360-ur-dark.png'),fullPage:false});
   results.push({surface:'public-long',viewport:{width:360,height:640},lang:'ur',theme:'dark',referenceLength:40,passed:true});console.log('PASS long reference: 360px Urdu dark admin heading/list and public card/viewer wrap 40-character reference without horizontal overflow');await context.close();
  }
  assert.deepEqual(errors,[],'No uncaught browser errors');fs.writeFileSync(path.join(output,longOnly?'manual-reference-browser-long-results.json':'manual-reference-browser-results.json'),JSON.stringify({productionRequests:false,results},null,2)+'\n');
 }catch(error){if(lastPage&&!lastPage.isClosed()){console.error('Admin message:',await lastPage.locator('#message').textContent().catch(()=>''));await lastPage.screenshot({path:path.join(output,'manual-reference-failure.png'),fullPage:false});}console.error('Browser errors:',errors);throw error;}
 finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
