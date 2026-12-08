'use strict';
// Local browser tests: all content, reviews, analytics and images are intercepted.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
let chromium;try{({chromium}=require(require.resolve('playwright',{paths:[__dirname,root,process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'']})))}catch(_){}
const executable=process.env.JSA_CHROMIUM||undefined;
const ready=chromium&&(!executable||fs.existsSync(executable));
const bi=(en,ur=en)=>({en,ur});
const propertyId='a21004dd-fcd4-4c09-bfcb-966bbf3ef73e';
function fixture(){
 const x={window:{},console,URL};vm.createContext(x);
 for(const file of ['site-content','feature-controls','public-theme','property-details','category-model','content-model'])vm.runInContext(fs.readFileSync(path.join(root,'assets/js/'+file+'.js'),'utf8'),x);
 const c=x.window.JSA_MODEL.normalize(x.window.SITE_CONTENT);c.appearance.defaultLanguage='en';c.appearance.defaultTheme='light';c.appearance.menuLayout='horizontal';
 c.gallery=[{id:'JEA-111',uid:propertyId,caption:bi('Farmhouse by the canal','نہر کے ساتھ فارم ہاؤس'),category:'farmhouse',status:'available',pricePkr:60000000,landArea:80,landUnit:'marla',marlaSqft:272.25,area:bi('Kot Radha Kishan','کوٹ رادھا کشن'),photos:[{src:'https://images.example.test/farm.svg',width:900,height:1200}]},{id:'JEA-222',caption:bi('Shop in Pattoki','پتوکی میں دکان'),category:'shops',status:'sold',pricePkr:3000000,photos:[{src:'https://images.example.test/shop.svg',width:1200,height:800}]}];
 c.advertisements=[{id:'AD-111',title:bi('Farm offer','فارم کی آفر'),description:bi('Ask about this property.'),tags:['farm'],propertyRef:propertyId,visible:true,cta:'whatsapp',photos:[{src:'https://images.example.test/ad.svg',width:900,height:1200}]}];
 c.profileGallery.posts=[{id:'POST-111',title:bi('Family memories','خاندانی یادیں'),caption:bi('A family memory.'),albumId:'family',visible:true,photos:[{src:'https://images.example.test/family.svg',width:900,height:900}]}];
 return x.window.JSA_MODEL.validate(x.window.JSA_MODEL.normalize(c));
}
async function site(){
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
 const server=http.createServer((req,res)=>{let rel=decodeURIComponent(new URL(req.url,'http://test').pathname).replace(/^\/JSA\/?/,'').replace(/^\/+|\/+$/g,'');if(!rel)rel='index.html';else if(!path.extname(rel))rel+='.html';const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}fs.readFile(file,(error,data)=>{if(error){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);});});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return{server,base:'http://127.0.0.1:'+server.address().port+'/JSA/'};
}
async function setup(browser,base,{width=390,height=844,lang='en',theme='light'}={}){
 const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[],calls=[];const c=fixture();
 page.on('pageerror',e=>errors.push(e.message));
 await context.addInitScript(({lang,theme})=>{localStorage.setItem('joyia-language',lang);localStorage.setItem('joyia-theme',theme);window.__persisted=[];addEventListener('pageshow',e=>window.__persisted.push(e.persisted));},{lang,theme});
 await context.route('**/*',route=>{const url=new URL(route.request().url());
  if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:JSON.stringify([{content:c,updated_at:'2026-12-08T14:00:00Z'}])});
  if(url.pathname.startsWith('/rest/v1/rpc/')){calls.push(url.pathname);const body=route.request().postDataJSON()||{};const result=url.pathname.endsWith('jsa_public_reviews')?[]:url.pathname.endsWith('jsa_property_like_state')?(body.p_keys||[]).map(property_key=>({property_key,liked:false,total:0})):true;return route.fulfill({contentType:'application/json',body:JSON.stringify(result)});}
  if(url.hostname==='images.example.test')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#164f43"/><text x="80" y="180" fill="white" font-size="38">Property poster</text></svg>'});
  if(url.origin===new URL(base).origin)return route.continue();return route.abort();
 });
 const load=async(relative='')=>{await page.goto(base+relative);await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');};
 const settled=async()=>{await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready'&&!document.querySelector('#public-back')?.disabled);};
 return {context,page,errors,calls,c,load,settled};
}
async function screenshot(page,name){if(!process.env.JSA_SCREENSHOTS)return;fs.mkdirSync(process.env.JSA_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.JSA_SCREENSHOTS,name+'.png'),fullPage:false});}

test('contextual public Back, shared links, feedback and safe page history',{skip:!ready,timeout:120000},async()=>{
 const {server,base}=await site();let browser;
 try{
  browser=await chromium.launch({executablePath:executable,headless:true,args:['--no-sandbox'],ignoreDefaultArgs:['--disable-back-forward-cache']});
  const e=await setup(browser,base),{page}=e;
  await e.load('index.html');assert.equal(await page.locator('#public-back').isVisible(),false,'Home has no fabricated previous destination');
  await page.locator('#menu-toggle').click();assert.equal(await page.locator('#public-back').isVisible(),true);
  await page.goBack();await page.waitForFunction(()=>document.documentElement.dataset.menuOpen==='false');assert.ok(page.url().endsWith('/index.html'));assert.equal(await page.locator('#public-back').isVisible(),false);
  await page.goForward();await page.waitForFunction(()=>document.documentElement.dataset.menuOpen==='true');
  await page.locator('#main-navigation a[href="gallery.html"]').click();await page.waitForURL('**/gallery.html');await e.settled();
  assert.equal(await page.locator('#public-back').isVisible(),true);
  await page.locator('#public-back').click();await page.waitForURL('**/index.html');await e.settled();assert.equal(await page.locator('#public-back').isVisible(),false);

  await e.load('gallery.html');await page.locator('#toggle-property-search').click();await page.locator('#search-query').fill('farm');await page.locator('#property-search button[type=submit]').click();await e.settled();
  assert.equal(await page.locator('#property-search-panel').isVisible(),false);assert.equal(await page.locator('#gallery figure').count(),1);assert.equal(new URL(page.url()).searchParams.get('q'),'farm');
  await page.locator('#toggle-property-search').click();await page.locator('#search-query').fill('draft text');await page.goBack();await e.settled();
  assert.equal(await page.locator('#property-search-panel').isVisible(),false);assert.equal(await page.locator('#search-query').inputValue(),'draft text');assert.equal(await page.locator('#gallery figure').count(),1);assert.equal(new URL(page.url()).searchParams.get('q'),'farm');
  await page.locator('#toggle-property-search').click();await page.locator('#search-query').fill('farm');await page.locator('#search-category').selectOption('farmhouse');await page.locator('#public-back').click();await e.settled();
  assert.equal(await page.locator('#property-search-panel').isVisible(),false);assert.equal(new URL(page.url()).searchParams.get('category'),'farmhouse');assert.equal(await page.locator('#gallery figure').count(),1);
  await page.locator('#gallery .property-details-button').click();assert.equal(await page.locator('#lightbox').evaluate(el=>el.open),true);
  await screenshot(page,'public-back-property-mobile');await page.locator('#lightbox [data-public-back]').click();await e.settled();assert.equal(await page.locator('#lightbox').evaluate(el=>el.open),false);assert.equal(new URL(page.url()).searchParams.get('q'),'farm');

  await e.load('gallery.html?property='+propertyId);await page.waitForFunction(()=>document.querySelector('#lightbox').open);
  await page.goBack();await e.settled();assert.equal(new URL(page.url()).searchParams.has('property'),false);assert.equal(await page.locator('#lightbox').evaluate(el=>el.open),false);
  await page.goForward();await page.waitForFunction(()=>document.querySelector('#lightbox').open);
  await page.reload();await e.settled();await page.goBack();await e.settled();assert.equal(new URL(page.url()).searchParams.has('property'),false,'Reloaded shared viewer adds no duplicate layer');

  await e.load('advertisements.html?ad=AD-111');await page.waitForFunction(()=>document.querySelector('#poster-collection-viewer').open);
  await page.locator('.collection-view-actions a.poster-secondary-action').click();await page.waitForURL('**/gallery.html?property=*');await e.settled();
  await page.locator('#lightbox [data-public-back]').click();await e.settled();assert.ok(new URL(page.url()).pathname.endsWith('gallery.html'));
  await page.locator('#public-back').click();await page.waitForURL('**/advertisements.html?ad=*');await e.settled();await page.waitForFunction(()=>document.querySelector('#poster-collection-viewer').open);
  await page.locator('#poster-collection-viewer [data-public-back]').click();await e.settled();assert.equal(new URL(page.url()).searchParams.has('ad'),false);
  await e.load('owner.html?post=POST-111');await page.waitForFunction(()=>document.querySelector('#poster-collection-viewer').open);await page.goBack();await e.settled();assert.equal(new URL(page.url()).searchParams.has('post'),false);

  await e.load('index.html');await page.locator('#ajtech-open').click();await page.waitForFunction(()=>document.querySelector('#ajtech-dialog').open);await page.goBack();await e.settled();assert.equal(await page.locator('#ajtech-dialog').evaluate(el=>el.open),false);
  await page.locator('.feedback-open').first().click();await page.locator('#feedback-name').fill('A visitor');await page.locator('#feedback-message').fill('Please retain this unfinished review.');
  const layerHistory=await page.evaluate(()=>history.length),layerUrl=page.url();
  await page.evaluate(()=>{document.documentElement.dataset.contentState='error';window.JSA_PUBLIC_NAVIGATION.suspend();window.JSA_PUBLIC_NAVIGATION.suspend();window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:false}));window.JSA_PUBLIC_NAVIGATION.resume();});
  assert.equal(await page.locator('#feedback-dialog').evaluate(el=>el.open),false,'Error or initial pageshow cannot reopen a modal over Retry');assert.equal(page.url(),layerUrl);assert.equal(await page.evaluate(()=>history.length),layerHistory,'Repeated error suspension never pops dialog history');
  await page.evaluate(()=>{document.documentElement.dataset.contentState='ready';window.JSA_PUBLIC_NAVIGATION.resume();});assert.equal(await page.locator('#feedback-dialog').evaluate(el=>el.open),true);assert.equal(await page.evaluate(()=>history.length),layerHistory,'Restoring a suspended dialog adds no history');
  assert.equal(await page.locator('#feedback-message').inputValue(),'Please retain this unfinished review.');
  await page.goBack();await e.settled();assert.equal(await page.locator('#feedback-dialog').evaluate(el=>el.open),false);assert.equal(await page.locator('#feedback-message').inputValue(),'Please retain this unfinished review.');
  await page.locator('.feedback-open').first().click();await screenshot(page,'public-back-feedback-mobile');assert.equal(await page.locator('#feedback-message').inputValue(),'Please retain this unfinished review.');await page.locator('#feedback-dialog [data-public-back]').click();await e.settled();
  const pending=page.waitForEvent('dialog');await page.locator('#menu-toggle').click();const navigating=page.locator('#main-navigation a[href="contact.html"]').click();const prompt=await pending;assert.equal(prompt.type(),'beforeunload');await prompt.dismiss();await navigating;
  assert.ok(page.url().endsWith('/index.html'));assert.equal(e.calls.filter(url=>url.endsWith('jsa_submit_feedback')).length,0);
  await page.evaluate(()=>document.querySelector('.feedback-form').reset());
  assert.deepEqual(e.errors,[]);await e.context.close();

  for(const config of [{width:390,height:844,lang:'ur',theme:'dark'},{width:1365,height:900,lang:'en',theme:'light'}]){
   const run=await setup(browser,base,config);await run.load('contact');
   assert.equal(await run.page.locator('#public-back').isVisible(),true);
   assert.equal(await run.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await screenshot(run.page,'public-back-'+config.width+'-'+config.lang+'-'+config.theme);
   await run.page.locator('#public-back').click();await run.page.waitForURL('**/index.html');await run.settled();assert.equal(await run.page.locator('#public-back').isVisible(),false);
   assert.deepEqual(run.errors,[]);await run.context.close();
  }
  const outside=await setup(browser,base);const outsideUrl=new URL('../outside',base).href;
  await outside.page.goto(outsideUrl);await outside.load('index.html');assert.equal(await outside.page.locator('#public-back').isVisible(),false,'Unknown or external predecessor is not claimed by site Back');
  await outside.page.goBack();assert.equal(outside.page.url(),outsideUrl,'Native Back at the root is free to leave the site');
  await outside.context.close();
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
