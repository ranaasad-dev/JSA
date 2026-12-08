'use strict';
// Local-only Chromium integration. Backend and image requests are intercepted.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
let chromium;try{({chromium}=require(require.resolve('playwright',{paths:[__dirname,root,process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'']})))}catch(_){}
const executable=process.env.JSA_CHROMIUM||undefined;
const available=chromium&&(!executable||fs.existsSync(executable));
const screenshotDir=process.env.JSA_SCREENSHOTS;
if(screenshotDir)fs.mkdirSync(screenshotDir,{recursive:true});
async function screenshot(page,setup,name){if(screenshotDir)await page.screenshot({path:path.join(screenshotDir,[name,setup.width,setup.lang,setup.theme].join('-')+'.png'),fullPage:false});}
const bi=(en,ur=en)=>({en,ur});
const uuid='8f3de132-8991-4a67-98ea-caf3d9f394a1';
function fixture(){
 const context={window:{},console,URL};vm.createContext(context);
 for(const name of ['site-content','feature-controls','public-theme','property-details','category-model','content-model'])vm.runInContext(fs.readFileSync(path.join(root,'assets/js/'+name+'.js'),'utf8'),context);
 const C=context.window.JSA_MODEL.normalize(context.window.SITE_CONTENT);C.appearance.defaultLanguage='en';C.appearance.defaultTheme='light';C.whatsappButton.visible=true;C.appearance.menuLayout='horizontal';
 C.gallery=[
  {id:'JEA-101',uid:uuid,caption:bi('Farmhouse by the canal','نہر کے ساتھ فارم ہاؤس'),type:bi('Farmhouse','فارم ہاؤس'),category:'farmhouse',area:bi('Kot Radha Kishan','کوٹ رادھا کشن'),landArea:80,landUnit:'marla',marlaSqft:272.25,pricePkr:60000000,status:'available',updated:'2026-12-08',details:{boundaryWall:true,tubeWell:true},photos:[{src:'https://images.example.test/portrait.webp',thumbnail:'https://images.example.test/portrait-small.webp',width:900,height:1200}]},
  {id:'JEA-102',caption:bi('Commercial property','کمرشل پراپرٹی'),type:bi('Shop','دکان'),category:'shops',area:bi('Pattoki','پتوکی'),landArea:5,landUnit:'marla',pricePkr:2500000,status:'sold',updated:'2026-12-07',photos:[{src:'https://images.example.test/landscape.webp',width:1200,height:700}]},
  {id:'JEA-103',caption:bi('Square property poster','پراپرٹی پوسٹر'),category:'plots',area:bi('Lahore','لاہور'),status:'available',updated:'2026-12-06',photos:[{src:'https://images.example.test/square.webp',width:1000,height:1000}]}
 ];
 C.advertisements=[{id:'AD-101',title:bi('Current property offers','موجودہ پراپرٹی آفرز'),description:bi('View the linked property details.'),visible:true,cta:'whatsapp',propertyRef:uuid,tags:['farmhouse'],photos:[{src:'https://images.example.test/landscape.webp',width:1200,height:700}]}];
 C.profileGallery.posts=[{id:'PROFILE-101',title:bi('A family memory','خاندانی یادگار'),caption:bi('Shared by the owner.'),albumId:'family',visible:true,photos:[{src:'https://images.example.test/square.webp',width:1000,height:1000}]}];
 return context.window.JSA_MODEL.validate(context.window.JSA_MODEL.normalize(C));
}
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
async function server(){
 const s=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
  const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);});
 });
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));return {s,base:'http://127.0.0.1:'+s.address().port+'/'};
}
test('mobile and desktop public browsing, poster ratios, toggles and independent galleries',{skip:!available,timeout:120000},async()=>{
 const {s,base}=await server();let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:executable,args:['--no-sandbox']});
  for(const setup of [{width:360,height:800,lang:'en',theme:'light'},{width:390,height:844,lang:'ur',theme:'dark'},{width:1365,height:900,lang:'en',theme:'light'}]){
   const context=await browser.newContext({viewport:{width:setup.width,height:setup.height},deviceScaleFactor:1});const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));let C=fixture();const likes=new Map();
   await context.addInitScript(({lang,theme})=>{localStorage.setItem('joyia-language',lang);localStorage.setItem('joyia-theme',theme);},{lang:setup.lang,theme:setup.theme});
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/rest/v1/jsa_content')return route.fulfill({contentType:'application/json',body:JSON.stringify([{content:C,updated_at:'2026-12-08T10:00:00Z'}])});
    if(url.pathname.startsWith('/rest/v1/rpc/')){
     const body=route.request().postDataJSON()||{};let result=true;
     if(url.pathname.endsWith('jsa_property_like_state'))result=(body.p_keys||[]).map(key=>({property_key:key,liked:likes.get(key)||false,total:likes.get(key)?1:0}));
     if(url.pathname.endsWith('jsa_set_property_like')){likes.set(body.p_property_key,body.p_liked);result=[{property_key:body.p_property_key,liked:body.p_liked,total:body.p_liked?1:0}];}
     if(url.pathname.endsWith('jsa_public_reviews'))result=[];
     return route.fulfill({contentType:'application/json',body:JSON.stringify(result)});
    }
    if(url.hostname==='images.example.test'){
     const [w,h]=url.pathname.includes('portrait')?[900,1200]:url.pathname.includes('landscape')?[1200,700]:[1000,1000];
     return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#164f43"/><rect x="30" y="30" width="${w-60}" height="${h-60}" fill="none" stroke="#ddc58b" stroke-width="8"/><text x="50%" y="45%" fill="white" text-anchor="middle" font-size="42">TEST PROPERTY POSTER</text><text x="50%" y="60%" fill="white" text-anchor="middle" font-size="30">${w} × ${h}</text></svg>`});
    }
    if(url.origin===new URL(base).origin)return route.continue();return route.abort();
   });
   await page.goto(base+'gallery.html');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');await page.locator('#gallery figure').first().waitFor();
   assert.equal(await page.locator('#gallery figure').count(),3);assert.equal(await page.locator('#property-search-panel').isVisible(),false);
   const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,cols:getComputedStyle(document.querySelector('#gallery')).gridTemplateColumns,ratios:[...document.querySelectorAll('#gallery .photo-open img')].map(i=>({expected:i.naturalHeight/i.naturalWidth,actual:i.getBoundingClientRect().height/i.getBoundingClientRect().width}))}));
   assert.ok(geometry.scroll<=geometry.width+1,JSON.stringify(geometry));if(setup.width<=700)assert.equal(geometry.cols.split(' ').length,1);
   for(const r of geometry.ratios)assert.ok(Math.abs(r.expected-r.actual)<.01,'Poster proportions must stay intact');
   await screenshot(page,setup,'gallery');
   await page.locator('#toggle-property-search').click();assert.equal(await page.locator('#property-search-panel').isVisible(),true);
   await screenshot(page,setup,'gallery-filters');
   await page.locator('#search-city').fill('Lahore');
   const cityList=page.locator('#'+await page.locator('#search-city').getAttribute('aria-controls'));
   await cityList.locator('[role=option]').first().waitFor();
   const listBox=await cityList.boundingBox();assert.ok(listBox.y>=0&&listBox.y+listBox.height<=setup.height+1,'Location choices stay inside the viewport');
   await cityList.locator('[role=option]').first().click();assert.ok(await page.locator('[name="cityId"]').inputValue(),'Choosing a city keeps its structured ID');
   await page.locator('#search-city').fill('');
   await page.locator('#search-query').fill('JEA-101');await page.locator('#property-search button[type="submit"]').click();assert.equal(await page.locator('#gallery figure').count(),1);
   const like=page.locator('#gallery [data-property-like]').first();await like.click();await page.waitForFunction(()=>document.querySelector('#gallery [data-property-like]').getAttribute('aria-pressed')==='true');
   await page.locator('#gallery .property-details-button').click();assert.equal(await page.locator('#lightbox').evaluate(el=>el.open),true);
   const wa=await page.locator('#photo-whatsapp').getAttribute('href');assert.ok(new URL(wa).searchParams.get('text').includes(uuid));
   await screenshot(page,setup,'property-viewer');
   await page.locator('#zoom-property-photo').click();assert.equal(await page.locator('.property-zoom-stage').evaluate(el=>el.classList.contains('is-zoomed')),true);
   await page.locator('#close-photo').click();await page.waitForFunction(()=>!new URL(location.href).searchParams.has('property'));assert.equal(await page.locator('#search-query').inputValue(),'JEA-101');
   if(setup.width<=700){
    await page.locator('#menu-toggle').click();assert.equal(await page.locator('#main-navigation').isVisible(),true);await page.keyboard.press('Escape');assert.equal(await page.locator('#main-navigation').isVisible(),false);
    const contacts=await page.evaluate(()=>{const wa=document.querySelector('.floating-whatsapp').getBoundingClientRect(),call=document.querySelector('.mobile-contact a').getBoundingClientRect();return {wa:{x:wa.x,y:wa.y,right:wa.right,bottom:wa.bottom},call:{x:call.x,y:call.y,right:call.right,bottom:call.bottom},width:innerWidth,height:innerHeight}});
    assert.ok(contacts.call.x<contacts.width/2&&contacts.call.right<=contacts.width-200&&contacts.wa.right<=contacts.width&&contacts.wa.bottom<contacts.call.y,'Fixed contacts retain the lower-right host-badge space in either language');
   }
   await page.goto(base+'advertisements.html');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');await page.locator('.poster-collection-card').first().waitFor();assert.equal(await page.locator('.poster-collection-card').count(),1);
   await screenshot(page,setup,'advertisements');
   await page.locator('.poster-collection-open').click();assert.equal(await page.locator('#poster-collection-viewer').evaluate(el=>el.open),true);await page.locator('.collection-view-close').click();
   await page.goto(base+'owner.html');await page.waitForFunction(()=>document.documentElement.dataset.contentState==='ready');await page.locator('.poster-collection-card').first().waitFor();assert.equal(await page.locator('.poster-collection-card').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.locator('#profile-gallery-section').scrollIntoViewIfNeeded();await screenshot(page,setup,'profile-albums');
   await page.evaluate(()=>{window.JSA_FEATURES.set(window.SITE_CONTENT,'profileGallery',false);document.dispatchEvent(new Event('jsa:content-updated'));});assert.equal(await page.locator('#profile-gallery-section').isVisible(),false);
   assert.deepEqual(errors,[],setup.lang+' public errors');await context.close();
  }
 }finally{await browser?.close();await new Promise(resolve=>s.close(resolve));}
});
