(async()=>{
'use strict';
const C=await window.JSA_CONTENT_READY;
if(!C)return;
if(!window.JSA_FEATURES||!window.JSA_PUBLIC_CONTROLS||!window.JSA_THEME){window.JSA_PUBLIC_CONTENT?.fail();return;}
const features=window.JSA_FEATURES,enabled=key=>features.enabled(C,key);
const root=document.documentElement;
let lang=root.lang;
const tr=v=>typeof v==='object'&&v!==null?(v[lang]||v.en||''):String(v??'');
const path=k=>k.split('.').reduce((o,x)=>o?.[x],C);
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=tr(value);if(cls)e.className=cls;return e};
function setImageSource(image,url){
 image.decoding='async';
 if(!url){image.removeAttribute('src');return}
 if(image.getAttribute('src')!==url)image.src=url;
}
function renderContentImages(scope=document){
 scope.querySelectorAll('[data-image]:not([data-image="logo"])').forEach(image=>{
  if(!window.JSA_PUBLIC_CONTROLS.elementEnabled(image,C)){image.removeAttribute('src');return}
  const dialog=image.closest('dialog');
  if(dialog&&!dialog.open){image.removeAttribute('src');return}
  setImageSource(image,C[image.dataset.image]);
 });
 document.querySelectorAll('.memorial-photo').forEach(image=>{
  if(!enabled('memorialPhoto')||!image.closest('dialog')?.open){image.removeAttribute('src');return}
  setImageSource(image,C.remembrance.image);
 });
}
const ICON_PATHS={"plot": "M3 20h18M5 17V9l7-6 7 6v8M9 20v-7h6v7M3 9l9-7 9 7", "commercial": "M5 21V3h14v18M3 21h18M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3", "shop": "M3 10l2-6h14l2 6M3 10c0 4 5 4 5 0 0 4 8 4 8 0 0 4 5 4 5 0M5 14v7h14v-7M9 21v-6h6v6", "house": "M2 11l10-8 10 8M5 10v11h14V10M9 21v-7h6v7", "field": "M12 21V6M12 13C5 13 4 8 4 8c6 0 8 5 8 5M12 10c7 0 8-5 8-5-6 0-8 5-8 5M3 21c5-5 13-5 18 0M12 6V2", "key": "M14 3a6 6 0 1 1-4 10l-7 7v-4l6-6a6 6 0 0 1 5-7M16 7h.01"};
function makeIcon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',ICON_PATHS[name]||ICON_PATHS.house);svg.append(path);return svg}
let category='all',activePhotos=[],activePhoto=0,activeProperty=null,photoOpener=null;
let galleryCriteria=null,galleryErrors=[],visibleProperties=12;
const SEARCH_LABELS={
 title:{en:'Find your property',ur:'اپنی پسند کی پراپرٹی تلاش کریں'},
 openSearch:{en:'Search & filters',ur:'تلاش اور فلٹر'},closeSearch:{en:'Close search',ur:'تلاش بند کریں'},
 searchHint:{en:'Filter by price, area or location',ur:'قیمت، رقبے یا علاقے کے مطابق تلاش کریں'},category:{en:'Property category',ur:'پراپرٹی کی قسم'},
 intro:{en:'Search by location, total price and land area. Open a poster to see the details.',ur:'علاقے، کل قیمت اور رقبے کے مطابق تلاش کریں۔ تفصیل کے لیے پوسٹر کھولیں۔'},
 query:{en:'Location, name or reference',ur:'علاقہ، نام یا حوالہ نمبر'},
 queryPlaceholder:{en:'e.g. Lahore or JEA-001',ur:'مثلاً لاہور یا JEA-001'},
 status:{en:'Availability',ur:'دستیابی'},allStatus:{en:'Any status',ur:'تمام پراپرٹیز'},available:{en:'Available',ur:'دستیاب'},sold:{en:'Sold',ur:'فروخت شدہ'},
 sort:{en:'Sort results',ur:'ترتیب'},updated_desc:{en:'Recently updated',ur:'حال ہی میں اپ ڈیٹ شدہ'},price_asc:{en:'Price: low to high',ur:'قیمت: کم سے زیادہ'},price_desc:{en:'Price: high to low',ur:'قیمت: زیادہ سے کم'},area_asc:{en:'Area: small to large',ur:'رقبہ: کم سے زیادہ'},area_desc:{en:'Area: large to small',ur:'رقبہ: زیادہ سے کم'},default:{en:'Original order',ur:'اصل ترتیب'},
 price:{en:'Total property price',ur:'پراپرٹی کی کل قیمت'},priceUnit:{en:'Enter prices in',ur:'قیمت کی اکائی'},rupees:{en:'Rupees (PKR)',ur:'روپے'},lakh:{en:'Lakh',ur:'لاکھ'},crore:{en:'Crore',ur:'کروڑ'},
 min:{en:'Minimum',ur:'کم سے کم'},max:{en:'Maximum',ur:'زیادہ سے زیادہ'},minPlaceholder:{en:'No minimum',ur:'کوئی کم از کم حد نہیں'},maxPlaceholder:{en:'No maximum',ur:'کوئی زیادہ سے زیادہ حد نہیں'},
 priceNote:{en:'Use the total asking price of the property.',ur:'تلاش پراپرٹی کی کل قیمت کے مطابق ہوتی ہے۔'},
 land:{en:'Land area',ur:'رقبہ'},landUnit:{en:'Area unit',ur:'رقبے کی اکائی'},anyUnit:{en:'Any unit',ur:'کوئی بھی اکائی'},acre:{en:'Acres',ur:'ایکڑ'},kanal:{en:'Kanal',ur:'کنال'},marla:{en:'Marla',ur:'مرلہ'},sqft:{en:'Square feet',ur:'مربع فٹ'},sqm:{en:'Square metres',ur:'مربع میٹر'},
 areaNote:{en:'Area searches and sorting compare listings recorded in the selected unit.',ur:'رقبے کی تلاش اور ترتیب منتخب اکائی میں درج پراپرٹیز کے مطابق ہوگی۔'},
 search:{en:'Search properties',ur:'پراپرٹیز تلاش کریں'},reset:{en:'Clear filters',ur:'فلٹر ہٹائیں'},
 noMatch:{en:'No matching properties',ur:'اس تلاش کے مطابق کوئی پراپرٹی نہیں ملی'},noMatchHelp:{en:'Try a wider price or area range, a different location, or clear the filters.',ur:'قیمت یا رقبے کی حد بڑھائیں، علاقہ بدلیں یا فلٹر ہٹا کر دوبارہ دیکھیں۔'},
 coverage:{en:'Listings without a recorded price or land area cannot appear in those range results.',ur:'جن پراپرٹیز کی قیمت یا رقبہ درج نہیں، وہ متعلقہ حد کی تلاش میں شامل نہیں ہوں گی۔'},
 openPoster:{en:'Open poster and details',ur:'پوسٹر اور تفصیل کھولیں'},whatsapp:{en:'Ask about this property on WhatsApp',ur:'اس پراپرٹی کی معلومات واٹس ایپ پر لیں'},
 invalid:{en:'Please correct the search fields below.',ur:'براہِ کرم تلاش کے درج ذیل خانے درست کریں۔'},
 numberError:{en:'Enter a valid non-negative number.',ur:'صفر یا اس سے بڑا درست عدد لکھیں۔'},priceRangeError:{en:'The minimum price cannot exceed the maximum price.',ur:'کم از کم قیمت زیادہ سے زیادہ قیمت سے بڑی نہیں ہو سکتی۔'},areaRangeError:{en:'The minimum area cannot exceed the maximum area.',ur:'کم از کم رقبہ زیادہ سے زیادہ رقبے سے بڑا نہیں ہو سکتا۔'},unitError:{en:'Choose an area unit for this range.',ur:'رقبے کی اس حد کے لیے اکائی منتخب کریں۔'},areaSortError:{en:'Choose an area unit before sorting by area.',ur:'رقبے کے مطابق ترتیب دینے کے لیے اکائی منتخب کریں۔'},choiceError:{en:'Choose a valid option.',ur:'درست آپشن منتخب کریں۔'}
};
const searchText=key=>tr(SEARCH_LABELS[key]);
const propertySearch=document.querySelector('#property-search');
const searchPanel=document.querySelector('#property-search-panel'),searchToggle=document.querySelector('#toggle-property-search');
function updateSearchDisclosure(){
 if(!searchPanel||!searchToggle)return;
 const open=!searchPanel.hidden,c=galleryCriteria;
 searchToggle.setAttribute('aria-expanded',String(open));
 document.querySelector('#property-search-toggle-label').textContent=searchText(open?'closeSearch':'openSearch');
 const count=c?[Boolean(c.query),Boolean(c.category),Boolean(c.status),c.minPrice!==null||c.maxPrice!==null,Boolean(c.landUnit)||c.minArea!==null||c.maxArea!==null,c.sort!=='updated_desc'].filter(Boolean).length:0;
 const badge=document.querySelector('#property-active-filters');badge.hidden=!count&&!galleryErrors.length;badge.textContent=galleryErrors.length?'!':String(count);
 const summary=document.querySelector('#property-search-summary');
 summary.textContent=galleryErrors.length?searchText('invalid'):count?(lang==='ur'?count+' فلٹر منتخب ہیں':count+' search settings applied'):searchText('searchHint');
 document.querySelector('#clear-collapsed-search').hidden=!count&&!galleryErrors.length;
}
function setSearchOpen(open,moveFocus=false){
 if(!searchPanel||!searchToggle)return;
 if(!enabled('propertySearch'))open=false;
 searchPanel.hidden=!open;updateSearchDisclosure();
 if(moveFocus&&enabled('propertySearch')){if(open)(propertySearch.querySelector('[aria-invalid="true"]')||propertySearch.elements.namedItem('query')).focus();else searchToggle.focus({preventScroll:true})}
}
function focusSearchResults(){
 const status=document.querySelector('#filter-status');if(!status)return;
 status.focus({preventScroll:true});status.scrollIntoView({block:'nearest',behavior:'auto'});
}
function propertyPhotos(s){return Array.isArray(s.photos)&&s.photos.length?s.photos.map(x=>typeof x==='string'?{src:x,alt:s.alt}:x):[{src:s.src,alt:s.alt}]}
function propertyVisible(s){return s&&enabled(s.status==='sold'?'soldProperties':'availableProperties');}
function positiveNumber(value){return typeof value==='number'&&Number.isFinite(value)&&value>0}
function propertySize(s){return positiveNumber(s.landArea)&&['acre','kanal','marla','sqft','sqm'].includes(s.landUnit)?s.landArea.toLocaleString('en-PK',{maximumFractionDigits:6})+' '+searchText(s.landUnit):tr(s.size)}
function propertyPrice(s){return positiveNumber(s.pricePkr)?s.pricePkr.toLocaleString('en-PK',{maximumFractionDigits:2})+' PKR':tr(s.demand)}
function propertyDetails(s){return [tr(s.type),propertySize(s),tr(s.area)].filter(Boolean).join(' · ')}
function propertyWhatsApp(s){
 const name=tr(s.caption||s.alt),details=propertyDetails(s),price=propertyPrice(s);
 const message=(lang==='ur'?'السلام علیکم، اس پراپرٹی کے بارے میں معلومات چاہیے: ':'Assalam-o-Alaikum, please share details about this property: ')+name+(details?' ('+details+')':'')+(s.id?' [ID: '+s.id+']':'')+(price?'\n'+(positiveNumber(s.pricePkr)?searchText('price'):tr(C.labels.demand))+': '+price:'');
 try{const url=new URL(C.whatsapp);url.searchParams.set('text',message);return url.href}catch(e){return C.whatsapp}
}
function showPropertyPhoto(){
 if(!enabled('posterViewer')||!propertyVisible(activeProperty)){document.querySelector('#lightbox')?.close();return;}
 const item=activePhotos[activePhoto];if(!item||!activeProperty)return;
 document.querySelector('#large-photo').src=item.src;
 document.querySelector('#large-photo').alt=tr(item.alt||activeProperty.alt||activeProperty.caption);
 document.querySelector('#photo-caption').textContent=tr(activeProperty.caption||activeProperty.alt);
 document.querySelector('#photo-count').textContent=(activePhoto+1)+' / '+activePhotos.length;
 document.querySelector('#photo-prev').disabled=activePhoto===0;
 document.querySelector('#photo-next').disabled=activePhoto===activePhotos.length-1;
 const status=document.querySelector('#photo-status');if(status){status.hidden=!['available','sold'].includes(activeProperty.status);status.textContent=tr(C.labels[activeProperty.status]);status.className='property-status '+activeProperty.status}
 const details=document.querySelector('#photo-details');
 if(details)details.textContent=[propertyDetails(activeProperty),activeProperty.id?tr(C.labels.reference)+': '+activeProperty.id:'',propertyPrice(activeProperty)?(positiveNumber(activeProperty.pricePkr)?searchText('price'):tr(C.labels.demand))+': '+propertyPrice(activeProperty):''].filter(Boolean).join(' · ');
 const link=document.querySelector('#photo-whatsapp');if(link){link.hidden=!enabled('propertyEnquiry');link.href=propertyWhatsApp(activeProperty);link.textContent=searchText('whatsapp')}
}
function localizePropertySearch(){
 if(!propertySearch)return;
 document.querySelectorAll('[data-search-label]').forEach(el=>el.textContent=searchText(el.dataset.searchLabel));
 document.querySelectorAll('[data-search-placeholder]').forEach(el=>el.placeholder=searchText(el.dataset.searchPlaceholder));
 propertySearch.setAttribute('aria-label',searchText('title'));
}
function readPropertySearch(){
 const engine=window.JSA_PROPERTY_SEARCH;
 if(!enabled('categoryFilters'))category='all';
 if(!enabled('propertySearch'))return engine.normalizeCriteria({category,sort:'updated_desc'});
 const get=name=>propertySearch.elements.namedItem(name).value;
 if(!enabled('propertySorting'))propertySearch.elements.namedItem('sort').value='updated_desc';
 for(const [status,key] of [['available','availableProperties'],['sold','soldProperties']]){
  const option=propertySearch.querySelector('option[value="'+status+'"]');
  if(option){option.hidden=!enabled(key);option.disabled=!enabled(key);}
  if(!enabled(key)&&get('status')===status)propertySearch.elements.namedItem('status').value='all';
 }
 let result=engine.normalizeCriteria({query:get('query'),category,status:get('status'),sort:get('sort'),minPrice:get('minPrice'),maxPrice:get('maxPrice'),minArea:get('minArea'),maxArea:get('maxArea'),landUnit:get('landUnit')});
 const multiplier=Number(get('priceUnit'));
 if(![1,100000,10000000].includes(multiplier))result.errors.push('priceUnit');
 if(!result.errors.length){
  const raw={...result.criteria};
  for(const key of ['minPrice','maxPrice'])if(raw[key]!==null){raw[key]*=multiplier;if(!Number.isFinite(raw[key])||raw[key]>Number.MAX_SAFE_INTEGER)result.errors.push(key)}
  if(!result.errors.length)result=engine.normalizeCriteria(raw);
 }
 return result;
}
function renderSearchErrors(){
 const box=document.querySelector('#search-errors');if(!box)return;
 box.replaceChildren();box.hidden=!galleryErrors.length;
 propertySearch.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
 if(!galleryErrors.length)return;
 box.append(text('strong',searchText('invalid')));
 const list=document.createElement('ul');
 const fields={priceRange:['minPrice','maxPrice'],areaRange:['minArea','maxArea'],areaSortUnit:['landUnit','sort']};
 const messages={priceRange:'priceRangeError',areaRange:'areaRangeError',landUnit:'unitError',areaSortUnit:'areaSortError',status:'choiceError',sort:'choiceError',priceUnit:'choiceError'};
 galleryErrors.forEach(key=>{
  const fieldNames=fields[key]||[key];
  fieldNames.forEach(name=>propertySearch.elements.namedItem(name)?.setAttribute('aria-invalid','true'));
  const name={minPrice:searchText('price')+' — '+searchText('min'),maxPrice:searchText('price')+' — '+searchText('max'),minArea:searchText('land')+' — '+searchText('min'),maxArea:searchText('land')+' — '+searchText('max')}[key];
  list.append(text('li',(name?name+': ':'')+searchText(messages[key]||'numberError')));
 });box.append(list);
}
function applyPropertySearch(focusError=false){
 const result=readPropertySearch();galleryCriteria=result.criteria;galleryErrors=result.errors;visibleProperties=12;renderGallery();
 if(focusError&&galleryErrors.length){setSearchOpen(true);propertySearch.querySelector('[aria-invalid="true"]')?.focus()}
 return !galleryErrors.length;
}
function resetPropertySearch(){
 const defaults={query:'',status:'all',sort:'updated_desc',minPrice:'',maxPrice:'',priceUnit:'100000',minArea:'',maxArea:'',landUnit:''};
 for(const [name,value] of Object.entries(defaults))propertySearch.elements.namedItem(name).value=value;
 category='all';applyPropertySearch();
}
function renderGallery(){
 const gallery=document.querySelector('#gallery');if(!gallery)return;
 if(!enabled('pageProperties')){gallery.replaceChildren();return;}
 localizePropertySearch();
 const currentSearch=readPropertySearch();galleryCriteria=currentSearch.criteria;galleryErrors=currentSearch.errors;
 if(!enabled('propertySearch'))setSearchOpen(false);
 renderSearchErrors();
 gallery.replaceChildren();
 const publicListings=C.gallery.filter(propertyVisible);
 const filters=document.querySelector('#gallery-filters');filters.replaceChildren();filters.hidden=!publicListings.length;
 const categoryGroup=document.querySelector('#property-category-group');if(categoryGroup)categoryGroup.hidden=!publicListings.length;
 filters.setAttribute('aria-label',lang==='ur'?'پراپرٹی کی قسم':'Property category');
 [{id:'all',name:C.labels.all},...C.categories].forEach(({id:key,name})=>{
  const b=text('button',name);b.type='button';b.dataset.category=key;b.setAttribute('aria-pressed',String(category===key));
  b.onclick=()=>{if(!enabled('categoryFilters'))return;category=key;applyPropertySearch();[...filters.children].find(el=>el.dataset.category===key)?.focus({preventScroll:true})};filters.append(b);
 });
 const items=galleryErrors.length?[]:window.JSA_PROPERTY_SEARCH.filter(publicListings,galleryCriteria);
 document.querySelector('#empty').hidden=publicListings.length>0;
 document.querySelector('#search-empty').hidden=!publicListings.length||!!items.length||!!galleryErrors.length;
 const status=document.querySelector('#filter-status');
 status.textContent=galleryErrors.length?searchText('invalid'):lang==='ur'?items.length+' میں سے '+Math.min(visibleProperties,items.length)+' پراپرٹیز دکھائی جا رہی ہیں':Math.min(visibleProperties,items.length)+' of '+items.length+' matching properties';
 const numericSearch=galleryCriteria.minPrice!==null||galleryCriteria.maxPrice!==null||galleryCriteria.minArea!==null||galleryCriteria.maxArea!==null;
 document.querySelector('#search-coverage').hidden=!numericSearch||!publicListings.some(s=>((galleryCriteria.minPrice!==null||galleryCriteria.maxPrice!==null)&&!positiveNumber(s.pricePkr))||((galleryCriteria.minArea!==null||galleryCriteria.maxArea!==null)&&!positiveNumber(s.landArea)));
 items.slice(0,visibleProperties).forEach(s=>{
  const canOpen=enabled('posterViewer');
  const f=document.createElement('figure'),open=text(canOpen?'button':'div','','photo-open');if(canOpen)open.type='button';open.dataset.propertyId=s.id;if(canOpen)open.setAttribute('aria-label',searchText('openPoster')+': '+tr(s.caption||s.alt));
  const im=document.createElement('img');im.src=propertyPhotos(s)[0].src;im.alt=tr(s.alt||s.caption);im.loading='lazy';im.decoding='async';im.width=900;im.height=675;open.append(im);
  if(canOpen)open.onclick=()=>{if(!enabled('posterViewer')||!propertyVisible(s))return;photoOpener=open;activeProperty=s;activePhotos=propertyPhotos(s);activePhoto=0;showPropertyPhoto();document.querySelector('#lightbox').showModal()};f.append(open);
  const caption=document.createElement('figcaption');if(s.caption)caption.append(text('strong',s.caption));
  const details=propertyDetails(s);if(details)caption.append(text('p',details,'gallery-details'));
  if(s.id)caption.append(text('p',tr(C.labels.reference)+': '+s.id,'property-reference'));
  const price=propertyPrice(s);if(price)caption.append(text('p',(positiveNumber(s.pricePkr)?searchText('price'):tr(C.labels.demand))+': '+price,'property-demand'));
  if(s.updated)caption.append(text('p',tr(C.labels.updated)+': '+s.updated,'property-updated'));
  if(propertyPhotos(s).length>1)caption.append(text('p',tr(C.labels.photos)+': '+propertyPhotos(s).length,'gallery-details'));
  if(['available','sold'].includes(s.status))caption.append(text('span',C.labels[s.status],'property-status '+s.status));
  if(enabled('propertyEnquiry')){const a=text('a',C.labels.enquire,'property-enquiry');a.href=propertyWhatsApp(s);a.target='_blank';a.rel='noopener noreferrer';a.dataset.feature='propertyEnquiry';caption.append(a);}f.append(caption);gallery.append(f);
 });
 const more=document.querySelector('#show-more-properties'),remaining=items.length-visibleProperties;more.hidden=remaining<=0;more.textContent=lang==='ur'?'مزید '+Math.min(12,Math.max(0,remaining))+' پراپرٹیز دکھائیں':'Show '+Math.min(12,Math.max(0,remaining))+' more properties';
 updateSearchDisclosure();
 if(activeProperty&&document.querySelector('#lightbox').open)showPropertyPhoto();
}
if(propertySearch){
 if(searchToggle&&searchPanel){
  setSearchOpen(false);
  searchToggle.onclick=()=>setSearchOpen(searchPanel.hidden,true);
  document.querySelector('#close-property-search').onclick=()=>setSearchOpen(false,true);
  searchPanel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!searchPanel.hidden){event.preventDefault();event.stopPropagation();setSearchOpen(false,true)}});
  document.querySelector('#clear-collapsed-search').onclick=()=>{resetPropertySearch();searchToggle.focus({preventScroll:true})};
 }
 propertySearch.addEventListener('submit',event=>{event.preventDefault();if(applyPropertySearch(true)){setSearchOpen(false);focusSearchResults()}});
 propertySearch.addEventListener('reset',event=>{event.preventDefault();resetPropertySearch()});
 propertySearch.elements.namedItem('sort').addEventListener('change',()=>applyPropertySearch());
 document.querySelector('#clear-empty-search').onclick=()=>{resetPropertySearch();focusSearchResults()};
 document.querySelector('#show-more-properties').onclick=()=>{const firstNew=visibleProperties;visibleProperties+=12;renderGallery();document.querySelectorAll('#gallery .photo-open')[firstNew]?.focus({preventScroll:true})};
 const box=document.querySelector('#lightbox');box.addEventListener('close',()=>{photoOpener?.focus({preventScroll:true});activeProperty=null});
}
function renderOffice(){
 if(!enabled('pageOffice'))return;
 const gallery=document.querySelector('#office-gallery');if(!gallery)return;gallery.replaceChildren();
 const photos=enabled('officePhotos')?C.office.photos:[];
 const feature=document.querySelector('#office-feature'),featureImg=document.querySelector('#office-feature-image');feature.hidden=!photos.length;if(photos.length){featureImg.src=photos[0].image;featureImg.alt=tr(photos[0].alt)||tr(C.labels.office)}else{featureImg.removeAttribute('src');featureImg.alt=''}
 photos.slice(1).forEach(photo=>{const figure=document.createElement('figure'),a=document.createElement('a'),img=document.createElement('img');a.href=photo.image;a.target='_blank';a.rel='noopener noreferrer';img.src=photo.image;img.alt=tr(photo.alt)||tr(C.labels.office);img.loading='lazy';img.width=900;img.height=675;a.append(img);figure.append(a);gallery.append(figure)});
 const hasMore=C.office.photos.length>1;document.querySelector('.office-gallery-section').hidden=!hasMore&&C.office.photos.length>0;document.querySelector('#office-empty').hidden=!!C.office.photos.length;document.querySelector('#office-empty').textContent=lang==='ur'?'دفتر کی تصاویر جلد شامل کی جائیں گی۔':'Office photographs will be added soon.';document.querySelector('#office-gallery-heading').textContent=lang==='ur'?'دفتر کی تصاویر':'A look around our office';
 document.querySelector('#office-address-label').textContent=lang==='ur'?'ہمارا پتہ':'FIND US';document.querySelector('#office-visit-label').textContent=lang==='ur'?'ہمارے دفتر آئیں':'Come visit us';
 const schedule=C.office.schedule,weekly=C.office.weekly,days=document.querySelector('#office-schedule-days'),hours=document.querySelector('#office-schedule-time'),fallback=document.querySelector('#office-hours-fallback'),list=document.querySelector('#office-weekly');
 document.querySelector('#office-hours-label').textContent=lang==='ur'?'دفتر کے اوقات':'Office hours';
 const format=t=>{const [h,m]=t.split(':').map(Number);return ((h%12)||12)+':'+String(m).padStart(2,'0')+' '+(h>=12?'PM':'AM')};
 days.hidden=weekly.enabled||!schedule.enabled;hours.hidden=weekly.enabled||!schedule.enabled;fallback.hidden=weekly.enabled||schedule.enabled;list.hidden=!weekly.enabled;
 if(schedule.enabled){days.textContent=tr(schedule.days);hours.textContent=format(schedule.opening)+' – '+format(schedule.closing)}
 list.replaceChildren();const names=lang==='ur'?['پیر','منگل','بدھ','جمعرات','جمعہ','ہفتہ','اتوار']:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];weekly.days.forEach((d,i)=>{const row=document.createElement('div'),name=text('span',names[i]),value=text('span',d.status==='closed'?(lang==='ur'?'بند':'Closed'):d.status==='unset'?(lang==='ur'?'مقرر نہیں':'Not set'):format(d.opening)+' – '+format(d.closing));if(d.status==='open'){value.dir='ltr';value.className='office-day-time'}row.append(name,value);list.append(row)});
 document.querySelector('#pakistan-clock-wrap').hidden=!schedule.showClock;document.querySelector('#pakistan-clock-label').textContent=lang==='ur'?'پاکستان کا وقت':'Pakistan time';updateOfficeClock();
}
let officeClockTimer=null;
function updateOfficeClock(){const clock=document.querySelector('#pakistan-clock');if(!clock||!enabled('officeClock'))return;try{clock.textContent=new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date())}catch(e){clock.textContent=''}}
function syncOfficeClock(){if(document.querySelector('#pakistan-clock')&&enabled('officeClock')){updateOfficeClock();if(!officeClockTimer)officeClockTimer=setInterval(updateOfficeClock,30000)}else if(officeClockTimer){clearInterval(officeClockTimer);officeClockTimer=null}}
function render(){
 if(!enabled('languageSwitch')){lang=C.appearance.defaultLanguage;root.lang=lang;root.dir=lang==='ur'?'rtl':'ltr';}
 if(!enabled('themeSwitch'))root.dataset.theme=C.appearance.defaultTheme;
 document.querySelectorAll('[data-owner-label]').forEach(e=>e.textContent=lang==='ur'?'تعارف دیکھیں':'View profile');
 const floatButton=document.querySelector('.floating-whatsapp');if(floatButton){const b=C.whatsappButton;floatButton.hidden=!b.visible;floatButton.dataset.shape=b.shape;floatButton.dataset.position=b.position;floatButton.style.backgroundColor=b.color;floatButton.style.color=window.JSA_THEME.readableText(b.color);floatButton.replaceChildren();if(b.icon!=='text'){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const shape=document.createElementNS(icon.namespaceURI,'path');shape.setAttribute('d',b.icon==='phone'?'M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.56 3.58.56a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.19 2.46.56 3.58a1 1 0 01-.25 1.02z':'M20.52 3.48A11.85 11.85 0 0012.05 0C5.45 0 .08 5.37.08 11.97c0 2.11.55 4.17 1.6 5.99L0 24l6.2-1.63a11.96 11.96 0 005.85 1.49c6.6 0 11.97-5.37 11.97-11.97 0-3.2-1.25-6.21-3.5-8.41zM12.05 21.84c-1.77 0-3.51-.47-5.04-1.38l-.36-.21-3.74.98 1-3.64-.24-.38a9.85 9.85 0 01-1.52-5.24c0-5.46 4.44-9.9 9.91-9.9a9.84 9.84 0 017 2.9 9.83 9.83 0 012.9 7c0 5.46-4.44 9.87-9.91 9.87zm5.43-7.39c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.47-2.4-1.49-.89-.79-1.49-1.49-1.66-1.79-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5 0-.2-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.87 1.22 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.08-.15-.28-.22-.58-.37z');shape.setAttribute('fill','currentColor');icon.append(shape);floatButton.append(icon)}if(b.shape!=='round'||b.icon==='text'){const label=document.createElement('span');label.textContent='WhatsApp';floatButton.append(label)}floatButton.setAttribute('aria-label','WhatsApp');}
 const ticker=document.querySelector('#announcement');if(ticker){ticker.hidden=!C.announcement.enabled; ticker.querySelector('.ticker-heading').textContent=tr(C.announcement.headline);ticker.querySelector('.ticker-message').textContent=tr(C.announcement.text);ticker.style.setProperty('--ticker-duration',C.announcement.speed+'s');} document.querySelectorAll('.owner-nav').forEach(e=>e.setAttribute('aria-label',lang==='ur'?'رانا عرفان کا تعارف':'View Rana Irfan profile'));
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=tr(path(e.dataset.t)));
 renderContentImages();
 document.querySelectorAll('[data-alt]').forEach(e=>e.alt=tr(path(e.dataset.alt)));
 document.querySelectorAll('[data-link]').forEach(e=>e.href=e.dataset.link==='whatsapp'?C.whatsapp+'?text='+encodeURIComponent(lang==='ur'?'السلام علیکم، موجودہ دستیاب پراپرٹیز کے بارے میں معلومات چاہیے۔':'Assalam-o-Alaikum, please share your currently available properties.'):C[e.dataset.link]);
 document.querySelectorAll('[data-developer-email]').forEach(e=>{e.textContent=C.developer.email;e.href='mailto:'+C.developer.email});
 document.querySelectorAll('[data-phone]').forEach(e=>e.textContent=C.phone);
 document.querySelectorAll('[data-poster]').forEach(e=>e.href=C.poster);
 document.querySelector('nav').setAttribute('aria-label',lang==='ur'?'مرکزی نیویگیشن':'Main navigation');
 document.querySelectorAll('[data-nav]').forEach(e=>{if(e.dataset.nav===document.body.dataset.page)e.setAttribute('aria-current','page')});
 document.title=(document.body.dataset.page==='owner'?tr(C.owner):tr(C.labels[document.body.dataset.page]))+' | '+tr(C.seo.title);
 document.querySelector('meta[name="description"]').content=tr(C.seo.description);
 document.querySelectorAll('meta[property="og:title"]').forEach(e=>e.content=tr(C.seo.title));
 document.querySelectorAll('meta[property="og:description"]').forEach(e=>e.content=tr(C.seo.description));
 document.querySelectorAll('meta[property="og:image"]').forEach(e=>e.content=new URL(C.seo.shareImage,document.baseURI).href);
 document.querySelectorAll('[data-business-email]').forEach(e=>{e.hidden=!C.email;e.textContent=C.email;e.href='mailto:'+C.email});
 document.querySelectorAll('.memorial-nav img').forEach(e=>setImageSource(e,enabled('memorial')?C.remembrance.icon:''));
 document.querySelectorAll('.quran-arabic-main').forEach(e=>e.textContent=C.remembrance.arabicVerse);
 document.querySelectorAll('.arabic-prayer').forEach(e=>e.textContent=C.remembrance.arabicPrayer);
 document.querySelectorAll('.memorial-hadith a').forEach(e=>e.href=C.remembrance.hadithUrl);
 const nav=document.querySelector('nav');nav.querySelectorAll('a').forEach(e=>e.remove());
 C.navigation.filter(item=>item.visible&&features.canNavigate(C,item.url,document.baseURI)).forEach(item=>{const link=text('a',item.label);link.href=item.url;if(item.id===document.body.dataset.page)link.setAttribute('aria-current','page');nav.insertBefore(link,nav.querySelector('[data-open-memorial]'))});
 const profileDetails=document.querySelector('#profile-details');if(profileDetails){profileDetails.replaceChildren();C.profileDetails.forEach(item=>{if(!tr(item.title)&&!tr(item.value))return;const el=document.createElement('div');el.className='profile-detail';el.append(text('strong',item.title),text('p',item.value));profileDetails.append(el)})}
 const socialIcons={facebook:'M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.02 10.125 11.927v-8.437H7.078v-3.49h3.047V9.412c0-3.027 1.792-4.699 4.533-4.699 1.313 0 2.686.235 2.686.235v2.97h-1.513c-1.49 0-1.956.93-1.956 1.884v2.27h3.328l-.532 3.49h-2.796V24C19.612 23.092 24 18.1 24 12.073z',instagram:'M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zm5 5a5 5 0 100 10 5 5 0 000-10zm0 2a3 3 0 110 6 3 3 0 010-6zm6-3a1.2 1.2 0 100 2.4A1.2 1.2 0 0018 6z',tiktok:'M16.7 1c.3 2.5 1.7 4 4.3 4.2v3.1c-1.5.1-2.8-.4-4.3-1.3v6.1c0 7.8-8.5 10.2-11.9 4.6-2.2-3.6-.8-10 6.3-10.2v3.3c-.5.1-1.1.2-1.6.4-1.5.5-2.3 1.4-2.1 3 .3 3.1 6 4 5.5-2V1z',youtube:'M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1C24 15.9 24 12 24 12s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6z',linkedin:'M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52C22 2.68 21.31 2 20.45 2zM8 19H5V9h3zm-1.5-11A1.5 1.5 0 116.5 5a1.5 1.5 0 010 3zM19 19h-3v-5c0-3-3-2.7-3 0v5h-3V9h3v1.4c1.5-2.7 6-2.9 6 2.6z',x:'M18.9 2h3.7l-8.1 9.2L24 22h-7.4l-5.8-7.5L4.2 22H.5l8.7-10L0 2h7.6l5.2 6.9z'};
 document.querySelectorAll('.social-links').forEach(container=>{container.replaceChildren();C.socialLinks.filter(s=>s.visible&&socialIcons[s.platform]&&/^https:\/\//i.test(s.url)).forEach(s=>{const a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',s.platform);a.title=s.platform;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',socialIcons[s.platform]);svg.append(path);a.append(svg);container.append(a)})});
 const services=document.querySelector('#services');if(services){services.replaceChildren();C.services.forEach((s,i)=>{const card=document.createElement('article');card.className='service';const top=document.createElement('div');top.className='service-top';const icon=document.createElement('span');icon.className='service-icon';icon.append(makeIcon(s.icon));icon.setAttribute('aria-hidden','true');top.append(icon,text('span',String(i+1).padStart(2,'0'),'service-no'));card.append(top,text('h3',s.title),text('p',s.text));services.append(card)})}
 const sizes=document.querySelector('#sizes');if(sizes){sizes.replaceChildren();C.sizes.forEach(s=>{const card=document.createElement('div');card.className='size';const parts=tr(s).split(' ');card.append(text('strong',parts.shift(),'size-number'),text('span',parts.join(' '),'size-unit'));sizes.append(card)})}
 const process=document.querySelector('#process');if(process){process.replaceChildren();C.steps.forEach((step,i)=>{const item=document.createElement('article');item.append(text('span',String(i+1).padStart(2,'0'),'step-number'),text('h3',step));process.append(item)})}
 renderGallery();
 renderOffice();
 renderMemorial();
 const faq=document.querySelector('#faq');if(faq){faq.replaceChildren();C.faq.forEach(item=>{const d=document.createElement('details');d.append(text('summary',item.q),text('p',item.a));faq.append(d)})}
 document.querySelectorAll('[data-developer-url]').forEach(e=>{const url=C.developer[e.dataset.developerUrl];e.hidden=!url;if(url)e.href=url;else e.removeAttribute('href')});
 document.querySelectorAll('[data-developer-portfolio]').forEach(e=>e.href=C.developer.portfolio);
 document.querySelectorAll('[data-developer-whatsapp]').forEach(e=>e.href=C.developer.whatsapp);
 const l=document.querySelector('#language');l.textContent=(lang==='en'?'🌐 اردو':'🌐 English');l.lang=lang==='en'?'ur':'en';l.setAttribute('aria-label',lang==='en'?'Switch to Urdu':'انگریزی میں تبدیل کریں');
 const topButton=document.querySelector('#back-to-top');topButton.setAttribute('aria-label',tr(C.labels.backToTop));topButton.title=tr(C.labels.backToTop);
 updateTheme();
 syncOfficeClock();
 window.JSA_PUBLIC_CONTROLS.apply(C);
}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function updateTheme(){const dark=root.dataset.theme==='dark';window.JSA_THEME.apply(root,C.appearance,dark?'dark':'light');const b=document.querySelector('#theme');b.textContent=(dark?'☀️ ':'🌙 ')+tr(C.labels[dark?'light':'dark']);b.setAttribute('aria-label',tr(C.labels[dark?'light':'dark']));b.setAttribute('aria-pressed',String(dark))}
document.querySelector('#language').onclick=()=>{if(!enabled('languageSwitch'))return;lang=lang==='en'?'ur':'en';root.lang=lang;root.dir=lang==='ur'?'rtl':'ltr';save('joyia-language',lang);render()};
document.querySelector('#theme').onclick=()=>{if(!enabled('themeSwitch'))return;root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';save('joyia-theme',root.dataset.theme);updateTheme()};
const menuToggle=document.querySelector('#menu-toggle'),mainNav=document.querySelector('#main-navigation');
function setMenu(open){if(!menuToggle||!mainNav)return;if(!enabled('navigation'))open=false;document.documentElement.dataset.menuOpen=open?'true':'false';menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Close menu':'Open menu')}
if(menuToggle){setMenu(false);menuToggle.onclick=()=>setMenu(menuToggle.getAttribute('aria-expanded')!=='true');document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuToggle.getAttribute('aria-expanded')==='true'){setMenu(false);menuToggle.focus()}});document.addEventListener('click',e=>{if(menuToggle.getAttribute('aria-expanded')==='true'&&!mainNav.contains(e.target)&&!menuToggle.contains(e.target))setMenu(false)})}
const topButton=document.querySelector('#back-to-top');
function updateTopButton(){topButton.hidden=!enabled('backToTop')||!features.pageEnabled(C,document.body.dataset.page)||window.scrollY<300}
window.addEventListener('scroll',updateTopButton,{passive:true});
topButton.onclick=()=>{if(!enabled('backToTop'))return;window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const main=document.querySelector(features.pageEnabled(C,document.body.dataset.page)?'#main':'#page-unavailable');main.setAttribute('tabindex','-1');main.focus({preventScroll:true});main.addEventListener('blur',()=>main.removeAttribute('tabindex'),{once:true})};
const close=document.querySelector('#close-photo');if(close)close.onclick=()=>document.querySelector('#lightbox').close();
const copy=document.querySelector('.copy-number');if(copy)copy.onclick=async()=>{if(!enabled('copyPhone'))return;let ok=false;try{await navigator.clipboard.writeText(C.phone);ok=true}catch(e){const t=document.createElement('textarea');t.value=C.phone;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();try{ok=document.execCommand('copy')}catch(e){}t.remove()}document.querySelector('#copy-status').textContent=tr(C.labels[ok?'copied':'copyFail']);copy.focus()};
document.querySelectorAll('[data-owner-label]').forEach(e=>e.textContent=lang==='ur'?'تعارف دیکھیں':'View profile');
const ownerDialog=document.querySelector('#owner-dialog'),ownerOpen=document.querySelector('#owner-open');
if(ownerDialog&&ownerOpen){ownerOpen.onclick=()=>{if(!enabled('ownerShortcut'))return;ownerDialog.showModal();renderContentImages(ownerDialog)};document.querySelector('#owner-close').onclick=()=>ownerDialog.close();ownerDialog.addEventListener('click',e=>{if(e.target===ownerDialog)ownerDialog.close()});}
const ajtechDialog=document.querySelector('#ajtech-dialog');
const ajtechOpen=document.querySelector('#ajtech-open');
if(ajtechDialog&&ajtechOpen){
 const card=document.querySelector('#ajtech-card');
 ajtechOpen.onclick=()=>{if(!enabled('developer'))return;card.src='ajtech-card/index.html';ajtechDialog.showModal()};
 document.querySelector('#ajtech-close').onclick=()=>ajtechDialog.close();
 ajtechDialog.addEventListener('close',()=>{card.removeAttribute('src');ajtechOpen.focus()});
 ajtechDialog.addEventListener('click',event=>{if(event.target===ajtechDialog){const r=ajtechDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)ajtechDialog.close()}});
}

let counts=[];try{counts=JSON.parse(localStorage.getItem('joyia-recitation')||'[]')}catch(e){}if(!Array.isArray(counts))counts=[];
function renderMemorial(){const select=document.querySelector('#recitation-select');if(!select)return;const selected=select.value||'0';select.replaceChildren();C.remembrance.tracks.forEach((track,i)=>{const option=text('option',track.name);option.value=String(i);select.append(option)});select.value=selected;
 const box=document.querySelector('#recitation-counters');box.replaceChildren();if(!enabled('personalCounters'))return;C.remembrance.counters.forEach((label,i)=>{const card=document.createElement('article');const n=Number.isSafeInteger(counts[i])&&counts[i]>=0?counts[i]:0;counts[i]=n;const value=text('output',String(n));value.setAttribute('aria-live','polite');const button=text('button',C.remembrance.add);button.type='button';button.onclick=()=>{if(!enabled('personalCounters'))return;counts[i]++;value.textContent=String(counts[i]);save('joyia-recitation',JSON.stringify(counts))};card.append(text('h4',label),value,button);box.append(card)})}
const memorialDialog=document.querySelector('#memorial-dialog');
function syncMemorialAudio(){
 const audio=document.querySelector('#memorial-audio'),select=document.querySelector('#recitation-select');if(!audio||!select)return;
 if(!enabled('memorialAudio')||!memorialDialog?.open){audio.pause();if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load();}return;}
 const selected=C.remembrance.tracks[Number(select.value)||0]||C.remembrance.tracks[0];
 if(selected&&audio.getAttribute('src')!==selected.src){audio.pause();audio.src=selected.src;}
}
if(memorialDialog){
 let opener;const audio=document.querySelector('#memorial-audio');
 document.querySelectorAll('[data-open-memorial]').forEach(b=>b.onclick=()=>{if(!enabled('memorial'))return;opener=b;memorialDialog.showModal();renderContentImages(memorialDialog);syncMemorialAudio()});
 document.querySelector('#memorial-close').onclick=()=>memorialDialog.close();
 memorialDialog.addEventListener('close',()=>{syncMemorialAudio();opener?.focus()});
 const select=document.querySelector('#recitation-select');
 select.onchange=()=>{syncMemorialAudio();document.querySelector('#audio-status').textContent=''};
 audio.onerror=()=>{if(enabled('memorialAudio'))document.querySelector('#audio-status').textContent=tr(C.remembrance.audioError)};
 document.querySelector('#reset-counters').onclick=()=>{if(!enabled('personalCounters'))return;counts=[];save('joyia-recitation','[]');renderMemorial()};
}
const prevPhoto=document.querySelector('#photo-prev'),nextPhoto=document.querySelector('#photo-next');if(prevPhoto){prevPhoto.onclick=()=>{if(activePhoto>0){activePhoto--;showPropertyPhoto()}};nextPhoto.onclick=()=>{if(activePhoto<activePhotos.length-1){activePhoto++;showPropertyPhoto()}}}

function renderConfirmedContent(){
 try{
  lang=root.lang;
  if(category!=='all'&&!C.categories.some(item=>item.id===category)){
   category='all';if(galleryCriteria)galleryCriteria.category='all';
  }
  if(activeProperty){
   const replacement=C.gallery.find(item=>item.id===activeProperty.id);
   if(!replacement||!propertyVisible(replacement)||!enabled('posterViewer'))document.querySelector('#lightbox')?.close();
   else{activeProperty=replacement;activePhotos=propertyPhotos(replacement);activePhoto=Math.min(activePhoto,activePhotos.length-1)}
  }
  render();
  syncMemorialAudio();
  updateTopButton();
  window.JSA_PUBLIC_CONTENT?.rendered();
 }catch(e){window.JSA_PUBLIC_CONTENT?.fail()}
}
document.addEventListener('jsa:content-updated',renderConfirmedContent);
renderConfirmedContent();
})().catch(()=>window.JSA_PUBLIC_CONTENT?.fail());
