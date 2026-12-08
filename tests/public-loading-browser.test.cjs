'use strict';
// Browser regression tests with intercepted content, fonts and images. No live backend.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const pages=['index','gallery','advertisements','owner','contact','office'];
let chromium;try{({chromium}=require(require.resolve('playwright',{paths:[__dirname,root,process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'']})))}catch(_){}
const executable=process.env.JSA_CHROMIUM;
const available=!!(chromium&&executable&&fs.existsSync(executable));
const unavailable=!chromium?'Playwright is not installed.':!executable||!fs.existsSync(executable)?'Set JSA_CHROMIUM to an installed Chromium executable.':false;
const browserTest=(name,fn)=>test(name,{skip:unavailable,timeout:60000},fn);
const deferred=()=>{let resolve;const promise=new Promise(done=>resolve=done);return {promise,resolve}};
let browser,server,base;
function fixture(){
 const box={window:{},console,URL};vm.createContext(box);
 for(const name of ['site-content','feature-controls','public-theme','property-details','category-model','content-model'])vm.runInContext(fs.readFileSync(path.join(root,'assets/js/'+name+'.js'),'utf8'),box);
 const C=box.window.JSA_MODEL.normalize(box.window.SITE_CONTENT);
 C.brand={en:'Confirmed current business',ur:'موجودہ تصدیق شدہ کاروبار'};C.gallery=[];return C;
}
before(async()=>{
 if(!available)return;
 server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname),file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)){response.writeHead(403);return response.end();}
  fs.readFile(file,(error,data)=>{if(error){response.writeHead(404);return response.end('Missing');}response.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/html');response.end(data)});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:executable,args:['--no-sandbox']});
});
after(async()=>{if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));});
async function context(options={}){
 const C=options.content||fixture(),c=await browser.newContext({viewport:options.viewport||{width:390,height:844}}),p=await c.newPage();
 const errors=[],requests=[];p.on('pageerror',error=>errors.push(error.message));
 if(options.clock)await p.clock.install();
 await c.addInitScript(({lang,theme})=>{localStorage.setItem('joyia-language',lang);localStorage.setItem('joyia-theme',theme);},{lang:options.lang||'en',theme:options.theme||'light'});
 await p.route('**/*',async route=>{
  const u=new URL(route.request().url());requests.push(u);
  try{
   if(options.intercept&&await options.intercept(route,u))return;
   if(u.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:JSON.stringify([{content:C,updated_at:'2026-12-08T10:00:00Z'}])});
   if(u.pathname.startsWith('/rest/v1/rpc/'))return route.fulfill({contentType:'application/json',body:u.pathname.endsWith('jsa_public_reviews')?'[]':'true'});
   if(u.origin===new URL(base).origin)return route.continue();
   if(u.hostname.includes('fonts.'))return route.abort();
   return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#164b36"/></svg>'});
  }catch(error){if(!p.isClosed())throw error;}
 });
 return {c,p,C,errors,requests,close:()=>c.close()};
}
async function screenshot(p,name){
 if(!process.env.JSA_SCREENSHOTS)return;
 fs.mkdirSync(process.env.JSA_SCREENSHOTS,{recursive:true});
 const cd=await p.context().newCDPSession(p),shot=await cd.send('Page.captureScreenshot');
 fs.writeFileSync(path.join(process.env.JSA_SCREENSHOTS,name+'.png'),Buffer.from(shot.data,'base64'));await cd.detach();
}

test('six public pages inline identical first-paint code before any external resource and defer dependent scripts',()=>{
 const css=fs.readFileSync(path.join(root,'assets/css/content-state.css'),'utf8').trim(),script=fs.readFileSync(path.join(root,'assets/js/loading-bootstrap.js'),'utf8').trim();
 for(const name of pages){
  const html=fs.readFileSync(path.join(root,name+'.html'),'utf8');
  assert.equal(html.match(/<style id="site-loading-critical">([\s\S]*?)<\/style>/)[1].trim(),css,name);
  assert.equal(html.match(/<script id="site-loading-bootstrap">([\s\S]*?)<\/script>/)[1].trim(),script,name);
  assert.equal(html.includes('src="assets/js/preferences.js"'),false);
  for(const tag of html.match(/<script\b[^>]*src="[^\"]+"[^>]*>/g)||[])assert.ok(/\bdefer\b|type="module"/.test(tag),name+': '+tag);
  for(const tag of html.match(/<link\b[^>]*href="assets\/css\/[^\"]+"[^>]*>/g)||[])assert.ok(tag.includes('media="print"')&&tag.includes('data-site-style'),name+': '+tag);
  assert.ok(html.indexOf('site-loading-bootstrap')<html.indexOf('https://fonts.googleapis.com'));
 }
});

browserTest('loader paints and remains readable while scripts, CSS and fonts are unavailable; ready waits for CSS, not images',async()=>{
 for(const mode of [{lang:'en',theme:'light'},{lang:'ur',theme:'dark'}]){
  const script=deferred(),style=deferred(),images=deferred();let holdScript=true,holdStyle=true,holdImages=true;
  const h=await context({...mode,clock:true,intercept:async(route,u)=>{
   if(u.pathname.endsWith('/public-theme.js')&&holdScript){await script.promise;await route.continue();return true;}
   if(u.pathname.endsWith('/style.css')&&holdStyle){await style.promise;await route.continue();return true;}
   if(u.pathname.includes('/storage/')&&holdImages){await images.promise;await route.abort();return true;}return false;
  }});
  try{
   await h.p.goto(base+'index.html',{waitUntil:'commit'});
   await h.p.locator('#site-content-state .site-state-card').waitFor({state:'visible',timeout:3000});
   assert.equal(await h.p.locator('#main').isVisible(),false);
   const geometry=await h.p.locator('#site-content-state').evaluate(el=>({position:getComputedStyle(el).position,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,body:!!document.body,scroll:document.documentElement.scrollWidth,screen:innerWidth}));
   assert.equal(geometry.position,'fixed');assert.ok(geometry.width>=389&&geometry.height>=843);assert.ok(geometry.scroll<=geometry.screen+1,JSON.stringify(geometry));
   assert.ok(await h.p.locator('#site-content-state [data-state-'+(mode.lang==='ur'?'ur':'en')+']').first().isVisible());
   await screenshot(h.p,'loading-first-paint-'+mode.lang+'-'+mode.theme);
   await h.p.clock.runFor(3600);assert.equal(await h.p.locator('[data-state-slow]').isVisible(),true);
   holdScript=false;script.resolve();await h.p.waitForFunction(()=>window.SITE_CONTENT?.brand.en==='Confirmed current business');
   assert.equal(await h.p.evaluate(()=>document.documentElement.dataset.contentState),'loading','Unstyled app must remain masked.');
   holdStyle=false;style.resolve();await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
   assert.equal(await h.p.locator('#site-content-state').isVisible(),false);
   assert.equal(await h.p.locator('#main').isVisible(),true);
   assert.equal(holdImages,true,'Image completion was not needed.');assert.deepEqual(h.errors,[]);
  }finally{holdImages=false;script.resolve();style.resolve();images.resolve();await h.close();}
 }
});

browserTest('missing required script or stylesheet gives a working retry instead of an endless blue page',async()=>{
 for(const missing of ['/remote-content.js','/app.js','/style.css']){
  let fail=true;
  const h=await context({intercept:async(route,u)=>{if(fail&&u.pathname.endsWith(missing)){await route.abort();return true;}return false;}});
  try{
   await h.p.goto(base+'gallery.html',{waitUntil:'domcontentloaded'});
   await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='error');
   assert.equal(await h.p.locator('[data-state-retry]').isVisible(),true);assert.equal(await h.p.locator('#main').isVisible(),false);
   await screenshot(h.p,'loading-resource-error-'+path.basename(missing));
   fail=false;await h.p.locator('[data-state-retry]').click();
   await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
   assert.equal(await h.p.locator('#main').isVisible(),true);
  }finally{await h.close();}
 }
});

browserTest('a late shared property or poster dialog cannot make error Retry inert or discard its selected URL',async()=>{
 const C=fixture(),uid='a21004dd-fcd4-4c09-bfcb-966bbf3ef73e',photo={src:'https://images.example.test/poster.svg',width:900,height:1200};
 C.gallery=[{id:'JEA-111',uid,caption:{en:'Shared property',ur:'پراپرٹی'},category:'farmhouse',status:'available',pricePkr:60000000,photos:[photo]}];
 C.advertisements=[{id:'AD-111',title:{en:'Shared advertisement',ur:'اشتہار'},description:{en:'Property advertisement',ur:'پراپرٹی کا اشتہار'},tags:['property'],propertyRef:uid,cta:'whatsapp',visible:true,photos:[photo]}];
 C.profileGallery.posts=[{id:'POST-111',title:{en:'Shared achievement',ur:'کامیابی'},caption:{en:'Achievement',ur:'کامیابی'},albumId:'achievements',visible:true,photos:[photo]}];
 for(const item of [
  {page:'gallery',param:'property',key:uid,dialog:'#lightbox',title:'#photo-caption'},
  {page:'advertisements',param:'ad',key:'AD-111',dialog:'#poster-collection-viewer',title:'.collection-view-title'},
  {page:'owner',param:'post',key:'POST-111',dialog:'#poster-collection-viewer',title:'.collection-view-title'}
 ]){
  let fail=true;const h=await context({content:C,intercept:async(route,u)=>{if(fail&&u.pathname.endsWith('/style.css')){await route.abort();return true;}return false;}});
  try{
   await h.p.goto(base+item.page+'.html?'+item.param+'='+item.key,{waitUntil:'domcontentloaded'});
   await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='error');
   await h.p.waitForFunction(selector=>Boolean(document.querySelector(selector)?.textContent.trim()),item.title);
   await h.p.waitForFunction(()=>document.querySelectorAll('dialog[open]').length===0);
   await h.p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(new URL(h.p.url()).searchParams.get(item.param),item.key,'Error must retain the selected shared link.');
   const historyBefore=await h.p.evaluate(()=>history.length);
   fail=false;await h.p.locator('[data-state-retry]').click();
   await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
   await h.p.waitForFunction(selector=>document.querySelector(selector)?.open,item.dialog);
   assert.equal(new URL(h.p.url()).searchParams.get(item.param),item.key);
   assert.equal(await h.p.evaluate(()=>history.length),historyBefore,'Retry reload must not add or consume a history layer.');
   assert.deepEqual(h.errors,[]);
  }finally{await h.close();}
 }
});

browserTest('independent startup deadline handles an upstream deferred script that never finishes',async()=>{
 const hold=deferred();const h=await context({clock:true,intercept:async(route,u)=>{if(u.pathname.endsWith('/supabase-config.js')){await hold.promise;await route.abort();return true;}return false;}});
 try{
  await h.p.goto(base+'contact.html',{waitUntil:'commit'});await h.p.locator('#site-content-state').waitFor({state:'visible'});
  await h.p.clock.runFor(25001);
  assert.equal(await h.p.evaluate(()=>document.documentElement.dataset.contentState),'error');
  assert.equal(await h.p.locator('[data-state-retry]').isVisible(),true);
  assert.equal(await h.p.evaluate(()=>!!window.JSA_PUBLIC_CONTENT),false);
 }finally{hold.resolve();await h.close();}
});

browserTest('database timeout and offline failures stay masked and retry successfully',async()=>{
 const hold=deferred();let stall=true;
 const h=await context({clock:true,intercept:async(route,u)=>{if(stall&&u.pathname==='/rest/v1/jsa_content'){await hold.promise;await route.abort();return true;}return false;}});
 try{
  await h.p.goto(base+'owner.html',{waitUntil:'domcontentloaded'});
  await h.p.waitForFunction(()=>!!window.JSA_CONTENT_READY);await h.p.clock.runFor(15001);
  assert.equal(await h.p.evaluate(()=>document.documentElement.dataset.contentState),'error');
  assert.match(await h.p.locator('[data-state-error-text="en"]').textContent(),/too long/);
  assert.equal(await h.p.locator('#main').isVisible(),false);
  await screenshot(h.p,'loading-timeout');
  stall=false;hold.resolve();await h.p.locator('[data-state-retry]').click();await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
 }finally{hold.resolve();await h.close();}
 const offline=await context({intercept:async(route,u)=>{if(u.pathname==='/rest/v1/jsa_content'){await route.abort('internetdisconnected');return true;}return false;}});
 try{
  await offline.c.addInitScript(()=>Object.defineProperty(navigator,'onLine',{get:()=>false}));
  await offline.p.goto(base+'office.html',{waitUntil:'domcontentloaded'});await offline.p.waitForFunction(()=>document.documentElement.dataset.contentState==='error');
  assert.match(await offline.p.locator('[data-state-error-text="en"]').textContent(),/offline/);
 }finally{await offline.close();}
});

browserTest('all six public pages render current data and release the loader without waiting for image downloads',async()=>{
 const h=await context();
 try{
  for(const name of pages){
   await h.p.goto(base+name+'.html',{waitUntil:'domcontentloaded'});await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
   assert.equal(await h.p.locator('#site-content-state').isVisible(),false,name);
   assert.equal(await h.p.locator('header .brand span').textContent(),'Confirmed current business',name);
  }
  assert.deepEqual(h.errors,[]);
 }finally{await h.close();}
});

browserTest('loader text and retry remain readable across every website palette and respect reduced motion',async()=>{
 const h=await context();
 try{
  await h.p.goto(base+'index.html',{waitUntil:'domcontentloaded'});await h.p.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');
  const checks=await h.p.evaluate(()=>{
   const root=document.documentElement,panel=document.querySelector('#site-content-state'),card=panel.querySelector('.site-state-card');
   const luminance=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>{n/=255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4)});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
   const contrast=(a,b)=>{a=luminance(a);b=luminance(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
   window.JSA_LOADING.setState('loading');const results=[];
   for(const preset of window.JSA_THEME.presets)for(const mode of ['light','dark']){
    root.dataset.theme=mode;window.JSA_THEME.apply(root,preset,mode);
    const background=getComputedStyle(card).backgroundColor;
    for(const selector of ['h1','p','.site-state-wait'])results.push({palette:preset.id,mode,selector,ratio:contrast(getComputedStyle(panel.querySelector(selector)).color,background)});
    const button=getComputedStyle(panel.querySelector('[data-state-retry]'));
    results.push({palette:preset.id,mode,selector:'retry',ratio:contrast(button.color,button.backgroundColor)});
   }
   return results;
  });
  assert.ok(checks.length>=72);
  for(const check of checks)assert.ok(check.ratio>=4.5,JSON.stringify(check));
  await h.p.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await h.p.locator('.site-state-spinner').evaluate(el=>getComputedStyle(el).animationName),'none');
 }finally{await h.close();}
});
