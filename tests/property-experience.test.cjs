'use strict';
// Optional DOM integration tests. Install jsdom locally; no browser or backend is required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let JSDOM;
try{({JSDOM}=require('jsdom'));}catch(_){}
const root=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const uuid1='e448077e-538a-48ee-b2a6-c855e1504781';
const uuid2='72319be2-e1ea-4a9e-9fd1-d9f1a201f9b1';
const uuid3='2cb040e1-7005-4fa3-9d07-737fe041d85f';
const bi=(en,ur=en)=>({en,ur});
async function boot({url='https://example.test/JSA/gallery.html',page='gallery.html',configure}={}){
 const dom=new JSDOM(source(page),{url,runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 w.HTMLElement.prototype.scrollIntoView=function(){};w.scrollTo=function(){};
 w.HTMLMediaElement.prototype.pause=function(){};
 w.HTMLMediaElement.prototype.load=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 w.HTMLDialogElement.prototype.close=function(){if(!this.open)return;this.removeAttribute('open');this.dispatchEvent(new w.Event('close'));};
 w.ResizeObserver=class{constructor(fn){this.fn=fn}observe(){this.fn()}disconnect(){}};
 const events=[],copied=[];
 w.JSA_ANALYTICS={track:(name,data)=>events.push({name,data})};
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async value=>copied.push(value)}});
 // Location menus are independently tested by their module. These stubs preserve native form behavior.
 w.JSA_LOCATIONS={
  attachCity:(input,options)=>({setValue:value=>{input.value=typeof value==='object'?(value.name?.[options.lang()]||value.city||''):String(value||'')},destroy(){}}),
  attachLocality:(input,options)=>({setValue:value=>{input.value=typeof value==='object'?(value.name?.[options.lang()]||''):String(value||'')},destroy(){}})
 };
 for(const file of ['assets/js/site-content.js','assets/js/feature-controls.js','assets/js/public-theme.js','assets/js/property-details.js','assets/js/category-model.js','assets/js/content-model.js','assets/js/property-search.js','assets/js/property-filters.js','assets/js/public-controls.js'])w.eval(source(file));
 const C=w.JSA_MODEL.normalize(w.SITE_CONTENT);
 C.gallery=[
  {uid:uuid1,id:'JEA-001',category:C.categories[0].id,caption:bi('Five Marla home plot','پانچ مرلہ پلاٹ'),alt:bi('Plot poster','پلاٹ کا پوسٹر'),type:bi('Residential plot','رہائشی پلاٹ'),area:bi('Lahore','لاہور'),location:{cityId:'lahore',city:bi('Lahore','لاہور'),locality:bi('Garden Town','گارڈن ٹاؤن'),province:'Punjab'},pricePkr:2500000,landArea:5,landUnit:'marla',marlaSqft:225,transaction:'sale',status:'available',updated:'2026-12-01',description:bi('Verified details for the plot.','پلاٹ کی تصدیق شدہ تفصیل۔'),visualType:'illustration',photos:[{src:'https://images.example.test/plot-full.webp',thumbnail:'https://images.example.test/plot-small.webp',width:1600,height:1600}]},
  {uid:uuid2,id:'JEA-002',category:'agricultural',caption:bi('One acre farm','ایک ایکڑ زمین'),type:bi('Agricultural land','زرعی زمین'),area:bi('Kotli, Nankana Sahib','کوٹلی، ننکانہ'),pricePkr:null,ratePkr:7000000,priceBasis:'acre',landArea:1,landUnit:'acre',marlaSqft:272.25,transaction:'sale',status:'sold',updated:'2026-12-02',photos:['https://images.example.test/farm.webp']},
  {uid:uuid3,id:'JEA-003',category:'houses',caption:bi('House for rent','مکان برائے کرایہ'),type:bi('House','مکان'),area:bi('Kot Radha Kishan','کوٹ رادھا کشن'),pricePkr:null,ratePkr:50000,priceBasis:'month',landArea:10,landUnit:'marla',marlaSqft:225,transaction:'rent',status:'available',updated:'2026-12-03',photos:['https://images.example.test/rental.webp']},
  {id:'JEA-DRAFT',category:C.categories[0].id,caption:bi('Private draft'),area:bi('Lahore'),status:'available',draft:true,photos:['https://images.example.test/private.webp']}
 ].map(w.JSA_PROPERTY_DETAILS.normalizeProperty);
 configure?.(C,w);
 let failures=0,renders=0;
 w.JSA_PUBLIC_CONTENT={fail(){failures++},rendered(){renders++}};
 w.JSA_CONTENT_READY=Promise.resolve(C);
 await w.eval(source('assets/js/app.js'));
 if(['owner.html','advertisements.html'].includes(page))await w.eval(source('assets/js/poster-collections.js'));
 await Promise.resolve();
 assert.equal(failures,0,'Public application must render without entering the content-error state.');
 assert.ok(renders>0,'Public render must finish.');
 return {dom,w,C,events,copied,close:()=>w.close(),field:name=>w.document.querySelector('[name="'+name+'"]')};
}
function submit(env){env.w.document.querySelector('#property-search').dispatchEvent(new env.w.Event('submit',{bubbles:true,cancelable:true}));}
const domTest=(name,fn)=>test(name,{skip:!JSDOM},fn);

domTest('published preview updates OG and Twitter together, removes stale duplicates and keeps title text inert',async()=>{
 const src='https://images.example.test/current-share.jpg';
 const e=await boot({configure:(C,w)=>{
  C.seo={title:bi('Joyia <img src=x onerror=alert(1)>','جوئیہ کا تعارف'),description:bi('Updated sharing description','نئی تفصیل'),shareImage:src,shareImageWidth:1200,shareImageHeight:630,shareImageType:'image/jpeg'};
  const duplicate=w.document.createElement('meta');duplicate.setAttribute('property','og:image');duplicate.content='https://images.example.test/old.jpg';w.document.head.append(duplicate);
  const old=w.document.createElement('meta');old.setAttribute('property','og:image:secure_url');old.content='https://images.example.test/deleted.jpg';w.document.head.append(old);
 }});
 try{
  const d=e.w.document;
  assert.equal(d.querySelectorAll('meta[property="og:image"]').length,1);assert.equal(d.querySelector('meta[property="og:image"]').content,src);assert.equal(d.querySelector('meta[name="twitter:image"]').content,src);
  assert.equal(d.querySelector('meta[property="og:image:secure_url"]'),null);assert.equal(d.querySelector('meta[property="og:image:width"]').content,'1200');assert.equal(d.querySelector('meta[property="og:image:height"]').content,'630');
  assert.equal(d.querySelector('meta[property="og:title"]').content,e.C.seo.title.en);assert.equal(d.querySelector('meta[name="twitter:title"]').content,e.C.seo.title.en);assert.equal(d.head.querySelector('img'),null);
  d.querySelector('#language').click();assert.equal(d.querySelector('meta[property="og:title"]').content,e.C.seo.title.ur);assert.equal(d.querySelector('meta[name="twitter:description"]').content,e.C.seo.description.ur);
  e.C.seo.shareImage='';d.dispatchEvent(new e.w.Event('jsa:content-updated'));
  assert.equal(d.querySelector('meta[property="og:image"]'),null);assert.equal(d.querySelector('meta[name="twitter:image"]'),null);assert.equal(d.querySelector('meta[property="og:image:width"]'),null);assert.equal(d.querySelector('meta[property="og:image:type"]'),null);assert.equal(d.querySelector('meta[name="twitter:card"]').content,'summary');
 }finally{e.close();}
});

domTest('gallery starts compact, loads thumbnails, and never lists a draft',async()=>{
 const e=await boot();try{
  assert.equal(e.w.document.querySelector('#property-search-panel').hidden,true);
  assert.equal(e.w.document.querySelector('#property-advanced-filters').open,false);
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,3);
  assert.equal(e.w.document.querySelector('[data-property-id="'+uuid1+'"] img').getAttribute('src'),'https://images.example.test/plot-small.webp');
  assert.equal(e.w.document.querySelector('img[src*="private"]'),null);
  assert.equal(e.w.document.querySelectorAll('.property-illustration').length,1);
 }finally{e.close()}
});

domTest('search persists readable filters in the URL and records only explicit submissions',async()=>{
 const e=await boot();try{
  e.field('query').value='plot';e.field('city').value='Lahore';e.field('maxPrice').value='25';e.field('landUnit').value='marla';e.field('minArea').value='5';e.field('maxArea').value='5';
  submit(e);
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
  const u=new URL(e.w.location.href);assert.equal(u.searchParams.get('q'),'plot');assert.equal(u.searchParams.get('city'),'Lahore');assert.equal(u.searchParams.get('maxPrice'),'25');
  assert.equal(e.events.filter(x=>x.name==='search').length,1);assert.equal(e.events.find(x=>x.name==='search').data.results,1);
  e.w.document.querySelector('#language').click();
  assert.equal(e.field('maxPrice').value,'25');assert.equal(e.field('query').value,'plot');
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
  assert.equal(e.events.filter(x=>x.name==='search').length,1);
 }finally{e.close()}
});

domTest('direct links open the full poster and copy the stable property URL',async()=>{
 const e=await boot({url:'https://example.test/JSA/gallery.html?property='+uuid1+'&lang=ur'});try{
  assert.equal(e.w.document.querySelector('#lightbox').open,true);
  assert.equal(e.w.document.documentElement.lang,'ur');
  assert.equal(e.w.document.querySelector('#large-photo').getAttribute('src'),'https://images.example.test/plot-full.webp');
  assert.equal(e.w.document.activeElement.id,'close-photo');
  const wa=new URL(e.w.document.querySelector('#photo-whatsapp').href);
  assert.ok(wa.searchParams.get('text').includes('property='+uuid1));
  assert.equal(e.w.document.querySelector('#photo-whatsapp').dataset.propertyRef,'JEA-001');
  e.w.document.querySelector('#copy-property-link').click();await Promise.resolve();
  assert.equal(e.copied.length,1);assert.equal(new URL(e.copied[0]).searchParams.get('property'),uuid1);
  assert.equal(e.events.filter(x=>x.name==='property_open').length,1);
  e.w.document.dispatchEvent(new e.w.Event('jsa:content-updated'));
  assert.equal(e.events.filter(x=>x.name==='property_open').length,1,'Refreshing the same open listing must not inflate opens.');
  e.w.document.querySelector('#close-photo').click();assert.equal(e.w.document.querySelector('#lightbox').open,false);assert.equal(new URL(e.w.location.href).searchParams.has('property'),false);
 }finally{e.close()}
});

domTest('missing, hidden, and draft property links disclose no unavailable listing details',async()=>{
 for(const requested of ['missing',uuid2,'JEA-DRAFT']){
  const e=await boot({url:'https://example.test/JSA/gallery.html?property='+requested,configure:(C,w)=>w.JSA_FEATURES.set(C,'soldProperties',false)});
  try{
   assert.equal(e.w.document.querySelector('#lightbox').open,false,requested);
   assert.equal(e.w.document.querySelector('#property-link-notice').hidden,false,requested);
   assert.equal(e.w.document.querySelector('#large-photo').hasAttribute('src'),false,requested);
   assert.equal(e.events.filter(x=>x.name==='property_open').length,0,requested);
  }finally{e.close()}
 }
});

domTest('closing a clicked property returns to the preceding search without losing filters',async()=>{
 const e=await boot();try{
  e.field('query').value='plot';submit(e);
  e.w.document.querySelector('#gallery .photo-open').click();
  assert.equal(e.w.document.querySelector('#lightbox').open,true);
  assert.equal(new URL(e.w.location.href).searchParams.get('property'),uuid1);
  const popped=new Promise(resolve=>e.w.addEventListener('popstate',resolve,{once:true}));
  e.w.document.querySelector('#close-photo').click();await popped;
  assert.equal(e.w.document.querySelector('#lightbox').open,false);assert.equal(e.field('query').value,'plot');assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
 }finally{e.close()}
});

domTest('the budget shortcut scales correctly with lakh, crore and custom amounts',async()=>{
 const e=await boot();try{
  const preset=e.w.document.querySelector('#search-budget-preset');preset.value='2500000';preset.dispatchEvent(new e.w.Event('change'));
  assert.equal(e.field('maxPrice').value,'25');
  e.field('priceUnit').value='10000000';e.field('priceUnit').dispatchEvent(new e.w.Event('change'));assert.equal(e.field('maxPrice').value,'0.25');
  e.field('maxPrice').value='0.4';e.field('maxPrice').dispatchEvent(new e.w.Event('input'));assert.equal(preset.value,'');
  submit(e);assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
 }finally{e.close()}
});

domTest('rent filters use the monthly amount and preserve per-period price labels',async()=>{
 const e=await boot();try{
  e.field('transaction').value='rent';e.field('transaction').dispatchEvent(new e.w.Event('change'));assert.equal(e.field('priceBasis').value,'month');
  assert.ok(e.w.document.querySelector('#search-budget-preset option[value="50000"]'),'Monthly budget presets use rental amounts.');
  e.field('priceUnit').value='1';e.field('minPrice').value='40000';e.field('maxPrice').value='60000';submit(e);
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
  assert.ok(e.w.document.querySelector('.property-demand').textContent.includes('Per month'));
  assert.equal(new URL(e.w.location.href).searchParams.get('priceBasis'),'month');
 }finally{e.close()}
});

domTest('changing a budget denomination preserves grouped and Urdu numeric amounts',async()=>{
 const e=await boot();try{
  e.field('priceUnit').value='1';e.field('priceUnit').dispatchEvent(new e.w.Event('change'));
  e.field('minPrice').value='۱٬۰۰۰٬۰۰۰';e.field('maxPrice').value='2,500,000';
  e.field('priceUnit').value='100000';e.field('priceUnit').dispatchEvent(new e.w.Event('change'));
  assert.equal(e.field('minPrice').value,'10');assert.equal(e.field('maxPrice').value,'25');
  submit(e);assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
 }finally{e.close()}
});

domTest('published changes close a newly hidden property while preserving the visitor search',async()=>{
 const e=await boot({url:'https://example.test/JSA/gallery.html?q=farm&property='+uuid2});try{
  assert.equal(e.w.document.querySelector('#lightbox').open,true);
  e.w.JSA_FEATURES.set(e.C,'soldProperties',false);e.w.document.dispatchEvent(new e.w.Event('jsa:content-updated'));
  assert.equal(e.w.document.querySelector('#lightbox').open,false);assert.equal(e.w.document.querySelector('#property-link-notice').hidden,false);assert.equal(e.field('query').value,'farm');
 }finally{e.close()}
});

domTest('turning off search ignores old query filters while independent categories remain usable',async()=>{
 const e=await boot({url:'https://example.test/JSA/gallery.html?q=no-results',configure:(C,w)=>w.JSA_FEATURES.set(C,'propertySearch',false)});try{
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,3);
  assert.equal(e.w.document.querySelector('#toggle-property-search').hasAttribute('data-feature-off'),true);
  assert.equal(e.w.document.querySelector('#property-category-group').hasAttribute('data-feature-off'),false);
  e.field('category').value='agricultural';e.field('category').dispatchEvent(new e.w.Event('change'));
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
 }finally{e.close()}
});

domTest('WhatsApp and viewer switches still control their new UI',async()=>{
 const e=await boot({configure:(C,w)=>{w.JSA_FEATURES.set(C,'whatsapp',false);w.JSA_FEATURES.set(C,'posterViewer',false)}});try{
  assert.equal(e.w.document.querySelectorAll('#gallery a.property-enquiry').length,0);
  assert.equal(e.w.document.querySelectorAll('#gallery button.photo-open').length,0);
  assert.equal(e.w.document.querySelector('#lightbox').hasAttribute('data-feature-off'),true);
 }finally{e.close()}
});

domTest('non-gallery pages still render with the shared app script',async()=>{
 for(const page of ['index.html','owner.html','contact.html','office.html','advertisements.html']){
  const e=await boot({page,url:'https://example.test/JSA/'+page});e.close();
 }
});

domTest('disabled category leaves existing properties visible but removes the filter choice',async()=>{
 const e=await boot({configure:C=>{C.categories.find(cat=>cat.id==='houses').enabled=false;}});try{
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,3);
  assert.equal(e.field('category').querySelector('option[value="houses"]'),null);
  assert.ok(e.w.document.querySelector('[data-property-id="'+uuid3+'"]'));
 }finally{e.close()}
});

domTest('category field search distinguishes unknown values and enforces units',async()=>{
 const e=await boot({configure:C=>{
  const p=C.gallery[0];p.category='petrol-pump';p.details={tyreShop:true,dailyPetrol:{value:1800,unit:'litre'}};
  C.categories.find(cat=>cat.id==='petrol-pump').fields.find(field=>field.id==='dailyPetrol').searchable=true;
 }});try{
  e.field('category').value='petrol-pump';e.field('category').dispatchEvent(new e.w.Event('change'));
  const tyre=e.w.document.querySelector('[data-special-field="tyreShop"]');tyre.value='no';tyre.dispatchEvent(new e.w.Event('change'));submit(e);
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,0);
  const yes=e.w.document.querySelector('[data-special-field="tyreShop"]');yes.value='yes';yes.dispatchEvent(new e.w.Event('change'));
  const min=e.w.document.querySelector('[data-special-field="dailyPetrol"][data-special-part="min"]');min.value='1000';min.dispatchEvent(new e.w.Event('input'));submit(e);
  assert.equal(e.w.document.querySelector('#search-errors').hidden,false,'A sales number is not comparable without its explicit unit');
  const unit=e.w.document.querySelector('[data-special-field="dailyPetrol"][data-special-part="unit"]');unit.value='litre';unit.dispatchEvent(new e.w.Event('change'));submit(e);
  assert.equal(e.w.document.querySelector('#search-errors').hidden,true);assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
  assert.ok(new URL(e.w.location.href).searchParams.has('details'));
  e.w.document.querySelector('#language').click();assert.equal(e.w.document.querySelectorAll('#gallery figure').length,1);
 }finally{e.close()}
});

domTest('property view keeps loaded pages after closing a later card',async()=>{
 const e=await boot({configure:C=>{C.gallery=Array.from({length:15},(_,i)=>({...C.gallery[0],uid:undefined,id:'JEA-'+(100+i)}));}});try{
  e.w.document.querySelector('#show-more-properties').click();assert.equal(e.w.document.querySelectorAll('#gallery figure').length,15);
  e.w.document.querySelectorAll('#gallery .photo-open')[13].click();
  const popped=new Promise(resolve=>e.w.addEventListener('popstate',resolve,{once:true}));e.w.document.querySelector('#close-photo').click();await popped;
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,15);
 }finally{e.close()}
});

domTest('Like service failures cannot prevent property browsing or enquiries',async()=>{
 const e=await boot({configure:(C,w)=>{w.JSA_LIKES={mount(){throw Error('offline')},refresh(){throw Error('offline')}}}});try{
  assert.equal(e.w.document.querySelectorAll('#gallery figure').length,3);
  e.w.document.querySelector('#gallery .photo-open').click();assert.equal(e.w.document.querySelector('#lightbox').open,true);
  assert.ok(e.w.document.querySelector('#photo-whatsapp').href.includes('wa.me'));
 }finally{e.close()}
});

function addCollections(C){
 C.advertisements=[
  {id:'AD-001',uid:'68d207e2-2699-4a1c-8ff3-38dba2361cfe',title:bi('Petrol pump announcement','پٹرول پمپ کا اشتہار'),description:bi('Business announcement'),tags:['petrol'],propertyRef:uuid1,visible:true,cta:'whatsapp',photos:[{src:'https://images.example.test/ad-full.webp',thumbnail:'https://images.example.test/ad-small.webp',width:1400,height:1600}]},
  {id:'AD-HIDDEN',title:bi('Hidden advertisement'),visible:false,photos:['https://images.example.test/hidden-ad.webp']}
 ];
 C.profileGallery.posts=[
  {id:'PROFILE-001',title:bi('Family gathering','خاندانی تقریب'),caption:bi('A shared memory'),albumId:'family',visible:true,photos:['https://images.example.test/family.webp']},
  {id:'PROFILE-002',title:bi('Achievement','کامیابی'),caption:bi('A milestone'),albumId:'achievements',visible:true,photos:['https://images.example.test/award.webp']}
 ];
}

domTest('advertisements show published posters, search, and reuse linked property enquiries',async()=>{
 const e=await boot({page:'advertisements.html',url:'https://example.test/JSA/advertisements.html',configure:addCollections});try{
  assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,1);
  assert.equal(e.w.document.querySelector('img[src*="hidden-ad"]'),null);
  const enquiry=new URL(e.w.document.querySelector('.poster-collection-card .property-enquiry').href).searchParams.get('text');
  assert.ok(enquiry.includes('AD-001'));assert.ok(enquiry.includes('JEA-001'));assert.ok(enquiry.includes('Garden Town'));assert.ok(enquiry.includes('property='+uuid1));
  const q=e.w.document.querySelector('.poster-collection-search input');q.value='nothing';q.form.dispatchEvent(new e.w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,0);
  q.form.dispatchEvent(new e.w.Event('reset',{bubbles:true,cancelable:true}));assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,1);
  e.w.document.querySelector('.poster-collection-open').click();assert.equal(e.w.document.querySelector('#poster-collection-viewer').open,true);assert.equal(e.w.document.querySelector('.collection-view-stage img').src,'https://images.example.test/ad-full.webp');
  e.w.document.querySelector('.collection-view-zoom').click();assert.equal(e.w.document.querySelector('.collection-view-stage').classList.contains('is-zoomed'),true);
 }finally{e.close()}
});

domTest('advertisement viewer and WhatsApp obey their independent parent-aware switches',async()=>{
 const e=await boot({page:'advertisements.html',url:'https://example.test/JSA/advertisements.html',configure:(C,w)=>{addCollections(C);w.JSA_FEATURES.set(C,'pageProperties',false);w.JSA_FEATURES.set(C,'whatsapp',false);}});try{
  assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,1);
  assert.equal(e.w.document.querySelector('.poster-collection-card .property-enquiry'),null);
  e.w.document.querySelector('.poster-collection-open').click();assert.equal(e.w.document.querySelector('#poster-collection-viewer').open,true,'Ads viewer must not inherit property-page toggle');
  e.w.JSA_FEATURES.set(e.C,'advertisementViewer',false);e.w.document.dispatchEvent(new e.w.Event('jsa:content-updated'));
  assert.equal(e.w.document.querySelector('#poster-collection-viewer').open,false);assert.equal(e.w.document.querySelectorAll('button.poster-collection-open').length,0);
 }finally{e.close()}
});

domTest('linked advertisements never bypass hidden listings or disabled property enquiries',async()=>{
 for(const change of [C=>{C.gallery[0].visible=false},C=>{C.gallery.shift()},(C,w)=>w.JSA_FEATURES.set(C,'pageProperties',false),(C,w)=>w.JSA_FEATURES.set(C,'availableProperties',false),(C,w)=>w.JSA_FEATURES.set(C,'propertyEnquiry',false)]){
  const e=await boot({page:'advertisements.html',url:'https://example.test/JSA/advertisements.html',configure:(C,w)=>{addCollections(C);change(C,w);}});
  try{
   assert.equal(e.w.document.querySelector('.poster-collection-card .property-enquiry'),null);
   e.w.document.querySelector('.poster-collection-open').click();assert.equal(e.w.document.querySelector('.collection-view-actions .property-enquiry'),null);
  }finally{e.close()}
 }
 const general=await boot({page:'advertisements.html',url:'https://example.test/JSA/advertisements.html',configure:(C,w)=>{addCollections(C);C.advertisements[0].propertyRef='';w.JSA_FEATURES.set(C,'propertyEnquiry',false);}});
 try{assert.ok(general.w.document.querySelector('.poster-collection-card .property-enquiry'),'An unlinked business advert retains its independent enquiry control.');}finally{general.close()}
});

domTest('profile albums keep private or disabled content out of their public UI and property search',async()=>{
 const e=await boot({page:'owner.html',url:'https://example.test/JSA/owner.html?post=PROFILE-001&lang=ur',configure:(C,w)=>{addCollections(C);w.JSA_FEATURES.set(C,'familyAlbum',false);}});try{
  assert.equal(e.w.document.documentElement.lang,'ur');
  assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,1);assert.equal(e.w.document.querySelector('img[src*="family"]'),null);
  assert.equal(e.w.document.querySelector('#poster-collection-viewer').open,false);assert.equal(e.w.document.querySelector('.poster-collection-notice').hidden,false);
  e.w.JSA_FEATURES.set(e.C,'profileGallery',false);e.w.document.dispatchEvent(new e.w.Event('jsa:content-updated'));
  assert.equal(e.w.document.querySelectorAll('.poster-collection-card').length,0);
 }finally{e.close()}
});
