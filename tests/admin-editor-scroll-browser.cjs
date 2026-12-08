/* Editor viewport regression. All backend/auth/storage responses are local fixtures. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright')):require('playwright');
const root=path.resolve(__dirname,'..'),origin='https://admin-navigation.test';
const image=fs.readFileSync(path.join(root,'assets/images/gallery/property-1.png'));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
function sdk(options){return `(()=>{const options=${JSON.stringify(options)};let record;window.__writes=[];
 function table(name){let action='select',payload,single=false;const q={};for(const method of ['select','eq','order','limit','range','gte','lte','in'])q[method]=()=>q;
 q.update=value=>{action='update';payload=value;return q};q.insert=value=>{action='insert';payload=value;return q};q.delete=()=>{action='delete';return q};q.maybeSingle=q.single=()=>{single=true;return q};
 q.then=(resolve,reject)=>Promise.resolve().then(()=>{if(!record){record={content:JSON.parse(JSON.stringify(SITE_CONTENT)),updated_at:'2026-12-08T10:00:00Z'};record.content.gallery=Array.from({length:options.rows||0},(_,i)=>({id:'JEA-'+String(i+1).padStart(3,'0'),uid:crypto.randomUUID(),category:'plots',caption:{en:'Fixture property '+i,ur:'ٹیسٹ پراپرٹی '+i},area:{en:'Pattoki',ur:'پتوکی'},status:'available',photos:['assets/images/gallery/property-1.png']}));}if(action!=='select'){window.__writes.push({name,action,payload});return{data:[],error:null};}if(name==='jsa_content')return{data:single?record:[record],error:null};return{data:[],error:null};}).then(resolve,reject);return q;}
 window.supabase={createClient:()=>({from:table,rpc:async()=>({data:[],error:null}),auth:{getSession:async()=>{if(options.holdSession)await new Promise(resolve=>window.__releaseSession=resolve);return{data:{session:options.noSession?null:{mock:true}},error:null};},getUser:async()=>options.authError?{data:{user:null},error:Error('Connection unavailable')}:{data:{user:{id:JSA_CONFIG.adminId}},error:null},onAuthStateChange:()=>{},signOut:async()=>({error:null})},storage:{from:bucket=>({upload:async()=>{if(window.__holdUpload){window.__holdUpload=false;await new Promise(resolve=>window.__releaseUpload=resolve);}return{error:null};},remove:async()=>({error:null}),list:async()=>({data:[],error:null}),getPublicUrl:name=>({data:{publicUrl:JSA_CONFIG.url+'/storage/v1/object/public/'+bucket+'/'+name}})})}})};})();`;}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.JSA_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const pages=[],errors=[];
 async function create(options={}){
  const page=await browser.newPage({viewport:{width:1366,height:960}});pages.push(page);page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());let releaseStyle;
  const styleGate=options.holdStyle?new Promise(resolve=>{releaseStyle=resolve;}):null;
  await page.route('**/*',async route=>{const url=new URL(route.request().url()),pathname=url.pathname;
   if(pathname.endsWith('/assets/vendor/supabase.js'))return route.fulfill({contentType:'text/javascript',body:sdk(options)});
   if(options.missingScript&&pathname.endsWith('/admin/property-editor.js'))return route.abort();
   if(url.origin!==origin){if(pathname.includes('/storage/'))return route.fulfill({contentType:'image/png',body:image});if(pathname.includes('/rest/v1/jsa_content'))return route.fulfill({contentType:'application/json',body:'[]'});return route.abort();}
   if(styleGate&&pathname==='/admin/admin.css')await styleGate;
   const file=path.resolve(root,'.'+decodeURIComponent(pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
   return route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });return{page,releaseStyle};
 }
 async function ready(page){await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-admin-boot'));await page.locator('#workspace:not([hidden])').waitFor();}
 async function section(page,id){if(await page.evaluate(()=>innerWidth<=850))await page.locator('#admin-menu-toggle').click();const link=page.locator('[data-section="'+id+'"]');await link.evaluate(el=>el.closest('details').open=true);await link.click();await page.waitForFunction(value=>history.state?.jsaAdminNavigation?.section===value,id);await page.waitForFunction(()=>!document.body.classList.contains('menu-open'));}
 async function state(page,section,step){await page.waitForFunction(({section,step})=>history.state?.jsaAdminNavigation?.section===section&&(!step||history.state.jsaAdminNavigation.view.step===step),{section,step});}
 async function settled(page){await page.evaluate(()=>Promise.all(document.getAnimations().map(animation=>animation.finished.catch(()=>{}))));}
 const shot=(page,name)=>page.screenshot({path:path.join(root,'../admin-navigation-'+name+'.png'),fullPage:false});

 async function assertControls(page,label){
  const result=await page.evaluate(()=>{
   const selectors=['#admin-back','#quick-save-draft','#quick-apply-draft','#publish','#editor-more-actions>summary'];
   return {width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1,controls:selectors.map(selector=>{const el=document.querySelector(selector),box=el.getBoundingClientRect(),point=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);return{selector,x:box.x,y:box.y,width:box.width,height:box.height,hit:el===point||el.contains(point),visible:box.width>0&&box.height>0};})};
  });
  assert.equal(result.overflow,false,label+' does not overflow horizontally');
  for(const box of result.controls){assert.ok(box.visible&&box.x>=-1&&box.x+box.width<=result.width+1&&box.y>=-1&&box.y+box.height<=result.height,label+' visible '+JSON.stringify(box));assert.ok(box.hit,label+' clickable '+box.selector);}
 }
 try{
  for(const viewport of [{width:1366,height:768},{width:1024,height:768},{width:360,height:800},{width:360,height:640}]){
   for(const language of ['en','ur']){
    const {page}=await create({rows:12});await page.setViewportSize(viewport);await page.goto(origin+'/admin/index.html');await ready(page);if(language==='ur'){await page.locator('#admin-language').click();await page.locator('#admin-theme').click();}
    const label=viewport.width+'x'+viewport.height+' '+language;
    await section(page,'properties');await page.evaluate(()=>window.scrollTo(0,650));await settled(page);
    await page.locator('.property-toolbar .primary').click();await page.locator('[data-property-field="caption.en"]').waitFor();await settled(page);
    assert.equal(await page.locator('.property-list-panel').isVisible(),false,label+' focused editor');
    const placement=await page.evaluate(()=>({panel:document.querySelector('.property-editor-panel').getBoundingClientRect().top,bar:document.querySelector('.publish-bar').getBoundingClientRect().bottom}));
    assert.ok(placement.panel>=placement.bar+8&&placement.panel<=placement.bar+20,label+' editor begins below sticky toolbar '+JSON.stringify(placement));
    await assertControls(page,label+' add');
    const field=page.locator('[data-property-field="caption.en"]');await field.fill('Poster viewport draft');await field.focus();const y=await page.evaluate(()=>scrollY);await page.keyboard.type(' retained');assert.ok(Math.abs((await page.evaluate(()=>scrollY))-y)<2,label+' typing does not jump');
    await page.locator('#quick-save-draft').click();assert.equal(await field.inputValue(),'Poster viewport draft retained');
    await page.locator('.property-steps button').nth(1).click();await state(page,'properties','location');await assertControls(page,label+' location');
    await page.locator('.property-steps button').nth(2).click();await state(page,'properties','pricing');await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await assertControls(page,label+' long form bottom');
    await page.locator('#editor-more-actions summary').click();assert.equal(await page.locator('#reload').isVisible(),true);assert.equal(await page.locator('#export').isVisible(),true);await page.keyboard.press('Escape');assert.equal(await page.locator('#editor-more-actions').getAttribute('open'),null);
    await page.locator('.property-editor-back').click();await page.waitForFunction(()=>!history.state.jsaAdminNavigation.view.editorKey);assert.equal(await page.locator('.property-list-panel').isVisible(),true);assert.equal(await page.locator('#quick-save-draft').isVisible(),false);assert.equal(await page.locator('#export').isVisible(),true);
    for(const id of ['advertisements','profile-gallery']){
     await section(page,id);await page.locator('.property-toolbar .primary').click();await page.locator('.property-workspace.is-editing').waitFor();await assertControls(page,label+' '+id+' add');
     await page.locator('.property-editor-panel input').first().fill('Poster retained '+id);await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await assertControls(page,label+' '+id+' bottom');
     await page.locator('#quick-save-draft').click();await page.locator('.property-editor-back').click();await page.waitForFunction(()=>!history.state.jsaAdminNavigation.view.editorKey);assert.equal(await page.locator('.property-list-panel').isVisible(),true);
    }
    assert.equal(await page.evaluate(()=>window.__writes.length),0,label+' navigation and draft save do not publish');
    await section(page,'properties');await page.locator('.property-summary-row').filter({hasText:'Poster viewport draft retained'}).click();await settled(page);
    if(viewport.width===360&&viewport.height===640)await shot(page,'editor-'+label.replaceAll(' ','-'));
    await page.close();console.log('PASS:',label,'property/ad/profile entry, sticky controls, more actions, no typing jump, list return and local draft');
   }
  }
  const stress=await create();await stress.page.setViewportSize({width:360,height:640});await stress.page.goto(origin+'/admin/index.html');await ready(stress.page);await stress.page.locator('#admin-language').click();await stress.page.locator('#admin-theme').click();
  await stress.page.locator('#display-settings summary').click();await stress.page.locator('#admin-font').selectOption('classic');await stress.page.locator('#admin-size').selectOption('18');await stress.page.locator('#display-settings summary').click();await section(stress.page,'properties');await stress.page.locator('.property-toolbar .primary').click();await assertControls(stress.page,'Urdu classic18 compact');
  await stress.page.evaluate(()=>document.documentElement.style.setProperty('--admin-font-size','22px'));await settled(stress.page);await assertControls(stress.page,'Urdu forced22 compact stress');await stress.page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await assertControls(stress.page,'Urdu forced22 compact stress bottom');await shot(stress.page,'editor-classic-urdu-22-stress');await stress.page.close();
  console.log('PASS: classic Urdu dark at supported 18px and forced 22px compact stress; empty catalogue Add.');
  assert.deepEqual(errors,[]);
 }catch(error){const page=pages.filter(p=>!p.isClosed()).at(-1);if(page){console.error('Admin message:',await page.locator('#message').textContent().catch(()=>''));await shot(page,'editor-failure');}console.error('Page errors:',errors);throw error;}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
