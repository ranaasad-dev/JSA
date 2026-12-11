(async()=>{
'use strict';
const C=await window.JSA_CONTENT_READY;
if(!C)return;
if(!window.JSA_FEATURES||!window.JSA_PUBLIC_CONTROLS||!window.JSA_THEME){window.JSA_PUBLIC_CONTENT?.fail();return;}
const features=window.JSA_FEATURES,enabled=key=>features.enabled(C,key);
const navigation=window.JSA_PUBLIC_NAVIGATION;navigation?.configure(C);
const root=document.documentElement;
const linkedLanguage=new URL(window.location.href).searchParams.get('lang');if(enabled('languageSwitch')&&['en','ur'].includes(linkedLanguage)){root.lang=linkedLanguage;root.dir=linkedLanguage==='ur'?'rtl':'ltr';}
let lang=root.lang;
function syncPublicHeaderHeight(){const header=document.querySelector('header');const height=header?.getBoundingClientRect().height;if(height>0)root.style.setProperty('--public-header-height',Math.ceil(height)+'px');}
if(typeof ResizeObserver==='function'){const header=document.querySelector('header');if(header)new ResizeObserver(syncPublicHeaderHeight).observe(header);}else window.addEventListener('resize',syncPublicHeaderHeight,{passive:true});
syncPublicHeaderHeight();
function trackPublicEvent(name,data){try{const result=window.JSA_ANALYTICS?.track?.(name,data);result?.catch?.(()=>{});}catch(_){}}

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
let galleryCriteria=null,galleryErrors=[],visibleProperties=12,lastResultCount=0;
let cityPicker=null,localityPicker=null,selectedCity=null,selectedLocality=null,urlFilterErrors=[];
let specialistFilters=null,specialistErrors=[],propertyZoomed=false,propertyRestoreY=null,previousPriceUnit=100000;
const SEARCH_LABELS={
 title:{en:'Find your property',ur:'اپنی پسند کی پراپرٹی تلاش کریں'},
 openSearch:{en:'Search & filters',ur:'تلاش اور فلٹر'},closeSearch:{en:'Close search',ur:'تلاش بند کریں'},openSearchShort:{en:'Search',ur:'تلاش'},closeSearchShort:{en:'Close',ur:'بند کریں'},
 searchHint:{en:'Search by reference, city, budget or area',ur:'حوالہ نمبر، شہر، بجٹ یا رقبے سے تلاش کریں'},category:{en:'Category',ur:'قسم'},allCategories:{en:'All categories',ur:'تمام اقسام'},
 intro:{en:'Choose what matters to you. Price and area filters are optional.',ur:'اپنی ضرورت منتخب کریں۔ قیمت اور رقبے کے فلٹر اختیاری ہیں۔'},
 query:{en:'Keyword or reference',ur:'لفظ یا حوالہ نمبر'},queryPlaceholder:{en:'Property name, feature or JEA-001',ur:'پراپرٹی کا نام، خصوصیت یا JEA-001'},
 exactReference:{en:'Exact reference',ur:'مکمل حوالہ نمبر'},referencePlaceholder:{en:'e.g. 001 or PUMP-001',ur:'مثلاً 001 یا PUMP-001'},referenceHint:{en:'Enter the full code shown on a listing. Other selected filters still apply.',ur:'پراپرٹی کا مکمل حوالہ نمبر لکھیں۔ باقی منتخب فلٹر بھی لاگو ہوں گے۔'},referenceError:{en:'Use a reference up to 100 characters.',ur:'حوالہ نمبر زیادہ سے زیادہ 100 حروف میں لکھیں۔'},
 city:{en:'City',ur:'شہر'},cityPlaceholder:{en:'Search a city',ur:'شہر تلاش کریں'},locality:{en:'Area / locality',ur:'علاقہ / محلہ'},localityPlaceholder:{en:'Search an area or village',ur:'علاقہ یا گاؤں تلاش کریں'},
 transaction:{en:'Looking to',ur:'مقصد'},allTransactions:{en:'Buy, rent or lease',ur:'خرید، کرایہ یا ٹھیکہ'},sale:{en:'Buy',ur:'خریدنا'},rent:{en:'Rent',ur:'کرایہ'},lease:{en:'Lease',ur:'ٹھیکہ / لیز'},
 forSale:{en:'For sale',ur:'برائے فروخت'},forRent:{en:'For rent',ur:'برائے کرایہ'},forLease:{en:'For lease',ur:'برائے ٹھیکہ / لیز'},
 status:{en:'Availability',ur:'دستیابی'},allStatus:{en:'Any status',ur:'تمام پراپرٹیز'},available:{en:'Available',ur:'دستیاب'},sold:{en:'Sold / unavailable',ur:'فروخت شدہ / غیر دستیاب'},
 sort:{en:'Sort results',ur:'ترتیب'},updated_desc:{en:'Recently updated',ur:'حال ہی میں اپ ڈیٹ شدہ'},price_asc:{en:'Price: low to high',ur:'قیمت: کم سے زیادہ'},price_desc:{en:'Price: high to low',ur:'قیمت: زیادہ سے کم'},area_asc:{en:'Area: small to large',ur:'رقبہ: کم سے زیادہ'},area_desc:{en:'Area: large to small',ur:'رقبہ: زیادہ سے کم'},default:{en:'Original order',ur:'اصل ترتیب'},
 advanced:{en:'More filters: budget, area & sorting',ur:'مزید فلٹر: بجٹ، رقبہ اور ترتیب'},
 price:{en:'Price',ur:'قیمت'},total:{en:'Total price',ur:'کل قیمت'},priceBasis:{en:'Compare prices by',ur:'قیمت کا حساب'},basis_total:{en:'Total property price',ur:'پراپرٹی کی کل قیمت'},basis_acre:{en:'Per acre',ur:'فی ایکڑ'},basis_kanal:{en:'Per kanal',ur:'فی کنال'},basis_marla:{en:'Per marla',ur:'فی مرلہ'},basis_month:{en:'Per month',ur:'ماہانہ'},basis_year:{en:'Per year',ur:'سالانہ'},
 budgetShortcut:{en:'Quick budget',ur:'بجٹ جلد منتخب کریں'},customBudget:{en:'Custom range',ur:'اپنی حد درج کریں'},upTo:{en:'Up to',ur:'تک'},priceUnit:{en:'Amount in',ur:'رقم کی اکائی'},rupees:{en:'Rupees (PKR)',ur:'روپے'},lakh:{en:'Lakh',ur:'لاکھ'},crore:{en:'Crore',ur:'کروڑ'},
 min:{en:'Minimum',ur:'کم سے کم'},max:{en:'Maximum',ur:'زیادہ سے زیادہ'},minPlaceholder:{en:'No minimum',ur:'کوئی کم از کم حد نہیں'},maxPlaceholder:{en:'No maximum',ur:'کوئی زیادہ سے زیادہ حد نہیں'},
 priceNote:{en:'Select total, per-area or rental price before comparing.',ur:'موازنہ کرنے سے پہلے کل قیمت، فی رقبہ یا کرائے کی اکائی منتخب کریں۔'},
 land:{en:'Land area',ur:'رقبہ'},landUnit:{en:'Area unit',ur:'رقبے کی اکائی'},anyUnit:{en:'Any unit',ur:'کوئی بھی اکائی'},acre:{en:'Acres',ur:'ایکڑ'},kanal:{en:'Kanal',ur:'کنال'},marla:{en:'Marla',ur:'مرلہ'},sqft:{en:'Square feet',ur:'مربع فٹ'},sqm:{en:'Square metres',ur:'مربع میٹر'},
 areaNote:{en:'Conversions use the measurement recorded for each property. Unknown measurements are not guessed.',ur:'اکائی کی تبدیلی ہر پراپرٹی کے درج شدہ پیمانے کے مطابق ہوگی۔ نامعلوم پیمانے کا اندازہ نہیں لگایا جاتا۔'},
 search:{en:'Show properties',ur:'پراپرٹیز دکھائیں'},reset:{en:'Clear filters',ur:'فلٹر ہٹائیں'},
 noMatch:{en:'No matching properties',ur:'اس تلاش کے مطابق کوئی پراپرٹی نہیں ملی'},noMatchHelp:{en:'Check the reference, try another city, widen your budget or clear a filter.',ur:'حوالہ نمبر چیک کریں، دوسرا شہر منتخب کریں، بجٹ کی حد بڑھائیں یا کوئی فلٹر ہٹائیں۔'},
 coverage:{en:'Some listings have no comparable price or area and are excluded from these filters.',ur:'کچھ پراپرٹیز کی متعلقہ قیمت یا رقبہ درج نہیں، اس لیے وہ ان فلٹرز کے نتائج میں شامل نہیں۔'},
 openPoster:{en:'Open poster and details',ur:'پوسٹر اور تفصیل کھولیں'},whatsapp:{en:'Ask on WhatsApp',ur:'واٹس ایپ پر معلومات لیں'},
 share:{en:'Share property',ur:'پراپرٹی شیئر کریں'},copyLink:{en:'Copy link',ur:'لنک کاپی کریں'},linkCopied:{en:'Property link copied.',ur:'پراپرٹی کا لنک کاپی ہو گیا۔'},copyFailed:{en:'Copy this property link:',ur:'یہ پراپرٹی لنک کاپی کریں:'},
 unavailableTitle:{en:'This property is not available to view',ur:'یہ پراپرٹی فی الحال دیکھنے کے لیے دستیاب نہیں'},unavailableText:{en:'The listing may have been removed or hidden. You can browse the other properties below.',ur:'یہ پراپرٹی ہٹا دی گئی ہے یا فی الحال دکھائی نہیں جا رہی۔ نیچے دوسری پراپرٹیز دیکھ سکتے ہیں۔'},dismiss:{en:'Dismiss',ur:'بند کریں'},
 zoomPoster:{en:'Zoom poster',ur:'پوسٹر بڑا کریں'},fitPoster:{en:'Fit poster',ur:'پورا پوسٹر'},
 photoMissing:{en:'Poster unavailable',ur:'پوسٹر دستیاب نہیں'},illustration:{en:'Illustrative image',ur:'تصویری خاکہ'},illustrationNote:{en:'This listing includes illustrative or AI-created visuals. Confirm the property details with the office.',ur:'اس پراپرٹی میں نمائشی یا AI سے تیار کردہ تصاویر شامل ہیں۔ اصل تفصیل دفتر سے تصدیق کریں۔'},
 details:{en:'Property details',ur:'پراپرٹی کی تفصیل'},description:{en:'Description',ur:'تفصیل'},reference:{en:'Reference',ur:'حوالہ نمبر'},location:{en:'Location',ur:'مقام'},type:{en:'Type',ur:'قسم'},priceUnknown:{en:'Contact for price',ur:'قیمت کے لیے رابطہ کریں'},closePoster:{en:'Close property',ur:'پراپرٹی بند کریں'},
 invalid:{en:'Please correct the highlighted filters.',ur:'براہِ کرم نمایاں کیے گئے فلٹر درست کریں۔'},
 numberError:{en:'Enter a valid non-negative number.',ur:'صفر یا اس سے بڑا درست عدد لکھیں۔'},priceRangeError:{en:'The minimum price cannot exceed the maximum price.',ur:'کم از کم قیمت زیادہ سے زیادہ قیمت سے بڑی نہیں ہو سکتی۔'},areaRangeError:{en:'The minimum area cannot exceed the maximum area.',ur:'کم از کم رقبہ زیادہ سے زیادہ رقبے سے بڑا نہیں ہو سکتا۔'},unitError:{en:'Choose an area unit for this range.',ur:'رقبے کی اس حد کے لیے اکائی منتخب کریں۔'},areaSortError:{en:'Choose an area unit before sorting by area.',ur:'رقبے کے مطابق ترتیب دینے کے لیے اکائی منتخب کریں۔'},choiceError:{en:'Choose a valid option.',ur:'درست آپشن منتخب کریں۔'}
};
const searchText=key=>tr(SEARCH_LABELS[key]||{en:key,ur:key});
const propertySearch=document.querySelector('#property-search');
const searchPanel=document.querySelector('#property-search-panel'),searchToggle=document.querySelector('#toggle-property-search');
const propertyDialog=document.querySelector('#lightbox');
const FILTER_DEFAULTS={query:'',reference:'',city:'',cityId:'',locality:'',category:'all',transaction:'all',status:'all',sort:'updated_desc',priceBasis:'total',priceUnit:'100000',minPrice:'',maxPrice:'',minArea:'',maxArea:'',landUnit:''};
const URL_FILTER_NAMES={query:'q'};
const filterField=name=>propertySearch?.elements.namedItem(name)||document.querySelector('[form="property-search"][name="'+name+'"]');
const filterValue=name=>filterField(name)?.value??FILTER_DEFAULTS[name]??'';
const filterNumber=value=>window.JSA_PROPERTY_SEARCH?.normalizeCriteria({minPrice:value}).criteria.minPrice??null;
const detailModel=()=>window.JSA_PROPERTY_DETAILS;
const propertyKey=p=>detailModel()?.stableKey(p)||String(p?.uid||p?.id||'');
const positiveNumber=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
const numberText=value=>value.toLocaleString('en-PK',{maximumFractionDigits:2});
function propertyPhotos(p){
 const source=Array.isArray(p?.photos)&&p.photos.length?p.photos:p?.src?[{src:p.src,alt:p.alt}]:[];
 return source.map(photo=>typeof photo==='string'?{src:photo,alt:p.alt}:photo).filter(photo=>photo&&typeof photo.src==='string'&&photo.src.trim());
}
function propertyVisible(p){return !!p&&p.visible!==false&&p.visibility!=='hidden'&&p.draft!==true&&p.isDraft!==true&&p.publicationStatus!=='draft'&&p.visibility!=='draft'&&enabled('pageProperties')&&['available','sold'].includes(p.status)&&enabled(p.status==='sold'?'soldProperties':'availableProperties');}
function propertySize(p){return positiveNumber(p.landArea)&&['acre','kanal','marla','sqft','sqm'].includes(p.landUnit)?numberText(p.landArea)+' '+searchText(p.landUnit):tr(p.size)}
function propertyLocation(p){return detailModel()?.locationText(p,lang)||tr(p.area)}
function priceIn(p,basis='total'){return detailModel()?.priceFor(p,basis)??(basis==='total'&&positiveNumber(p.pricePkr)?p.pricePkr:null)}
function propertyPrice(p){
 if(positiveNumber(p.ratePkr)&&p.priceBasis&&p.priceBasis!=='total')return numberText(p.ratePkr)+' PKR · '+searchText('basis_'+p.priceBasis);
 const total=priceIn(p,'total');
 return positiveNumber(total)?numberText(total)+' PKR':tr(p.demand);
}
function secondaryPrice(p){
 if(!positiveNumber(p.ratePkr)||!p.priceBasis||p.priceBasis==='total'||['month','year'].includes(p.priceBasis))return '';
 const total=priceIn(p,'total');return positiveNumber(total)?searchText('total')+': '+numberText(total)+' PKR':'';
}
function propertyType(p){return tr(p.type)||tr(C.categories.find(item=>item.id===p.category)?.name)}
function propertyDetails(p){return [propertyType(p),propertySize(p),propertyLocation(p)].filter(Boolean).join(' · ')}
function propertyUrl(p){
 const script=document.querySelector('script[src*="assets/js/app.js"]');
 const base=script?new URL('../../',new URL(script.getAttribute('src'),document.baseURI)):new URL('.',document.baseURI);
 const url=new URL('gallery.html',base);url.searchParams.set('property',propertyKey(p));url.searchParams.set('lang',lang);return url.href;
}
function propertyWhatsApp(p){
 const name=tr(p.caption)||tr(p.alt),details=propertyDetails(p),price=propertyPrice(p);
 const message=(lang==='ur'?'السلام علیکم، اس پراپرٹی کے بارے میں معلومات چاہیے: ':'Assalam-o-Alaikum, please share details about this property: ')+name+(details?' ('+details+')':'')+(p.id?' [ID: '+p.id+']':'')+(price?'\n'+searchText('price')+': '+price:'')+'\n'+propertyUrl(p);
 try{const url=new URL(C.whatsapp);url.searchParams.set('text',message);return url.href}catch(_){return C.whatsapp}
}
function setFilterValue(name,value){
 const field=filterField(name);if(!field)return;
 const wanted=String(value??'');field.value=wanted;
 if(field.tagName==='SELECT'&&field.value!==wanted){field.value=FILTER_DEFAULTS[name];urlFilterErrors.push(name);}
}
function writeGalleryUrl({property,mode='replace',modalEntry=false}={}){
 if(!propertySearch)return;
 const url=new URL(window.location.href);
 for(const [name,defaultValue] of Object.entries(FILTER_DEFAULTS)){
  const key=URL_FILTER_NAMES[name]||name;
  const value=name==='category'?category:filterValue(name);
  if(value!==defaultValue&&value!=='')url.searchParams.set(key,value);else url.searchParams.delete(key);
 }
 const specialistState=enabled('propertySearch')?specialistFilters?.state():{};if(specialistState&&Object.keys(specialistState).length)url.searchParams.set('details',JSON.stringify(specialistState));else url.searchParams.delete('details');
 if(property!==undefined){if(property)url.searchParams.set('property',property);else url.searchParams.delete('property');}
 if(url.searchParams.has('property')||url.searchParams.has('lang'))url.searchParams.set('lang',lang);
 if(mode==='push'&&modalEntry){try{const state={...window.history.state,jsaVisibleProperties:visibleProperties,jsaScrollY:window.scrollY};if(navigation)navigation.writeState(state,window.location.href,{mode:'replace'});else window.history.replaceState(state,'',window.location.href)}catch(_){}}
 const state={...(window.history.state||{}),jsaGallery:true,jsaModalEntry:modalEntry,jsaVisibleProperties:visibleProperties,jsaScrollY:window.scrollY};
 if(url.href===window.location.href&&mode==='push')return;
 try{if(navigation)navigation.writeState(state,url.href,{mode,context:modalEntry?'property':null});else window.history[mode==='push'?'pushState':'replaceState'](state,'',url.href)}catch(_){}
}
function hydrateSearchFromUrl(){
 if(!propertySearch)return;
 const params=new URL(window.location.href).searchParams;urlFilterErrors=[];
 const requestedLanguage=params.get('lang');
 if(enabled('languageSwitch')&&['en','ur'].includes(requestedLanguage)){lang=requestedLanguage;root.lang=lang;root.dir=lang==='ur'?'rtl':'ltr';}
 for(const [name,value] of Object.entries(FILTER_DEFAULTS))setFilterValue(name,params.get(URL_FILTER_NAMES[name]||name)??value);
 category=filterValue('category')||'all';
 try{specialistFilters?.setState(JSON.parse(params.get('details')||'{}'));}catch(_){specialistFilters?.setState({});}
 specialistFilters?.render();
 selectedCity=filterValue('cityId')?{id:filterValue('cityId'),city:filterValue('city'),name:{en:filterValue('city'),ur:filterValue('city')}}:null;
 selectedLocality=null;
 if(cityPicker)cityPicker.setValue(filterValue('cityId')||filterValue('city'));
 if(localityPicker)localityPicker.setValue(filterValue('locality'));
 visibleProperties=Math.max(12,Number(window.history.state?.jsaVisibleProperties)||12);previousPriceUnit=Number(filterValue('priceUnit'))||100000;
 const advanced=document.querySelector('#property-advanced-filters');
 if(advanced)advanced.open=['minPrice','maxPrice','minArea','maxArea','landUnit'].some(name=>filterValue(name)!=='')||filterValue('sort')!=='updated_desc'||filterValue('priceBasis')!=='total';
}
function installLocationInputs(){
 if(!propertySearch)return;
 const city=filterField('city'),locality=filterField('locality');
 if(!city||!locality)return;
 city.addEventListener('input',()=>{selectedCity=null;filterField('cityId').value='';selectedLocality=null;locality.value='';});
 locality.addEventListener('input',()=>{selectedLocality=null});
 if(!window.JSA_LOCATIONS)return;
 const publicLocationContent=()=>({...C,gallery:C.gallery.filter(propertyVisible)});
 cityPicker=window.JSA_LOCATIONS.attachCity(city,{content:publicLocationContent,lang:()=>lang,allowCustom:false,onSelect:place=>{
  selectedCity=place;filterField('cityId').value=place?.id||'';selectedLocality=null;
  locality.value='';if(localityPicker)localityPicker.setValue('');
 }});
 localityPicker=window.JSA_LOCATIONS.attachLocality(locality,{content:publicLocationContent,lang:()=>lang,city:()=>selectedCity||city.value,allowCustom:false,onSelect:place=>{selectedLocality=place;}});
}
function updateSearchDisclosure(){
 if(!searchPanel||!searchToggle)return;
 const open=!searchPanel.hidden,c=galleryCriteria;
 searchToggle.setAttribute('aria-expanded',String(open));
 searchToggle.setAttribute('aria-label',searchText(open?'closeSearch':'openSearch'));
 document.querySelector('#property-search-toggle-label').textContent=searchText(open?'closeSearch':'openSearch');
 document.querySelector('#property-search-toggle-short').textContent=searchText(open?'closeSearchShort':'openSearchShort');
 const count=c?[Boolean(c.query),Boolean(c.reference),Boolean(c.city||c.cityId),Boolean(c.locality),Boolean(c.category),Boolean(c.transaction),Boolean(c.status),c.minPrice!==null||c.maxPrice!==null,Boolean(c.landUnit)||c.minArea!==null||c.maxArea!==null,c.sort!=='updated_desc',c.priceBasis&&c.priceBasis!=='total'].filter(Boolean).length+(specialistFilters?.count()||0):0;
 const badge=document.querySelector('#property-active-filters');badge.hidden=!count&&!galleryErrors.length;badge.textContent=galleryErrors.length?'!':String(count);
 document.querySelector('#property-search-summary').textContent=galleryErrors.length?searchText('invalid'):count?(lang==='ur'?count+' فلٹر منتخب ہیں':count+' filters applied'):searchText('searchHint');
 document.querySelector('#clear-collapsed-search').hidden=!count&&!galleryErrors.length;
}
function setSearchOpen(open,moveFocus=false,fromHistory=false){
 if(!searchPanel||!searchToggle)return;if(!enabled('propertySearch'))open=false;
 searchPanel.hidden=!open;updateSearchDisclosure();
 if(!fromHistory){if(open)navigation?.enterContext('search');else navigation?.leaveContext('search');}
 if(moveFocus&&enabled('propertySearch')){if(open)(propertySearch.querySelector('[aria-invalid="true"]')||filterField('query'))?.focus();else searchToggle.focus({preventScroll:true})}
}
function focusSearchResults(){const status=document.querySelector('#filter-status');if(status){status.focus({preventScroll:true});status.scrollIntoView({block:'nearest',behavior:'auto'});}}
function localizePropertySearch(){
 if(!propertySearch)return;
 document.querySelectorAll('[data-search-label]').forEach(el=>el.textContent=searchText(el.dataset.searchLabel));
 document.querySelectorAll('[data-search-placeholder]').forEach(el=>el.placeholder=searchText(el.dataset.searchPlaceholder));
 propertySearch.setAttribute('aria-label',searchText('title'));refreshBudgetPresets();
 if(selectedCity?.name&&cityPicker)cityPicker.setValue(selectedCity);
 if(selectedLocality&&localityPicker)localityPicker.setValue(selectedLocality);
}
function refreshBudgetPresets(){
 const preset=document.querySelector('#search-budget-preset');if(!preset)return;
 preset.replaceChildren();const custom=text('option',searchText('customBudget'));custom.value='';preset.append(custom);
 const basis=filterValue('priceBasis'),amounts=basis==='month'?[10000,25000,50000,100000,200000,500000]:basis==='year'?[100000,250000,500000,1000000,2500000,5000000]:[1000000,2500000,5000000,10000000,20000000,50000000];
 for(const amount of amounts){const unit=amount>=10000000?'crore':amount>=100000?'lakh':'rupees',value=amount/(unit==='crore'?10000000:unit==='lakh'?100000:1);const label=numberText(value)+' '+searchText(unit);const option=text('option',lang==='ur'?label+' '+searchText('upTo'):searchText('upTo')+' '+label);option.value=String(amount);preset.append(option);}
 const max=filterNumber(filterValue('maxPrice'))*Number(filterValue('priceUnit'));preset.value=!filterValue('minPrice')&&max>0?String(max):'';if(!preset.value)preset.value='';
}
function refreshCategoryOptions(){
 const select=filterField('category');if(!select)return;
 select.replaceChildren();
 [{id:'all',name:SEARCH_LABELS.allCategories},...C.categories.filter(item=>item.enabled!==false)].forEach(item=>{const option=text('option',item.name);option.value=item.id;select.append(option);});
 if(category!=='all'&&!C.categories.some(item=>item.id===category&&item.enabled!==false))category='all';
 select.value=enabled('categoryFilters')?category:'all';
}
function readPropertySearch(){
 const engine=window.JSA_PROPERTY_SEARCH;
 category=enabled('categoryFilters')?(filterValue('category')||'all'):'all';
 if(!enabled('propertySearch'))return engine.normalizeCriteria({category,sort:'updated_desc'});
 if(!enabled('propertySorting'))setFilterValue('sort','updated_desc');
 for(const [status,key]of [['available','availableProperties'],['sold','soldProperties']]){
  const option=filterField('status')?.querySelector('option[value="'+status+'"]');if(option){option.hidden=!enabled(key);option.disabled=!enabled(key)}
  if(!enabled(key)&&filterValue('status')===status)setFilterValue('status','all');
 }
 const raw={category};
 for(const name of ['query','reference','city','cityId','locality','transaction','status','sort','priceBasis','minPrice','maxPrice','minArea','maxArea','landUnit'])raw[name]=filterValue(name);
 let result=engine.normalizeCriteria(raw);
 const multiplier=Number(filterValue('priceUnit'));
 if(![1,100000,10000000].includes(multiplier))result.errors.push('priceUnit');
 if(!result.errors.length){
  const scaled={...result.criteria};
  for(const key of ['minPrice','maxPrice'])if(scaled[key]!==null){scaled[key]*=multiplier;if(!Number.isFinite(scaled[key])||scaled[key]>Number.MAX_SAFE_INTEGER)result.errors.push(key)}
  if(!result.errors.length)result=engine.normalizeCriteria(scaled);
 }
 specialistErrors=enabled('propertySearch')?specialistFilters?.validate()||[]:[];
 result.errors=[...new Set([...result.errors,...urlFilterErrors,...specialistErrors.map(error=>error.key)])];return result;
}
function renderSearchErrors(){
 const box=document.querySelector('#search-errors');if(!box)return;
 box.replaceChildren();box.hidden=!galleryErrors.length;
 document.querySelectorAll('[form="property-search"][aria-invalid],#property-search [aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
 if(!galleryErrors.length)return;
 box.append(text('strong',searchText('invalid')));const list=document.createElement('ul');
 const fields={priceRange:['minPrice','maxPrice'],areaRange:['minArea','maxArea'],areaSortUnit:['landUnit','sort']};
 const messages={reference:'referenceError',priceRange:'priceRangeError',areaRange:'areaRangeError',landUnit:'unitError',areaSortUnit:'areaSortError',status:'choiceError',sort:'choiceError',priceUnit:'choiceError',priceBasis:'choiceError',transaction:'choiceError',category:'choiceError'};
 for(const key of galleryErrors){
  (fields[key]||[key]).forEach(name=>filterField(name)?.setAttribute('aria-invalid','true'));
  const label={minPrice:searchText('price')+' — '+searchText('min'),maxPrice:searchText('price')+' — '+searchText('max'),minArea:searchText('land')+' — '+searchText('min'),maxArea:searchText('land')+' — '+searchText('max')}[key];
  const specialistError=specialistErrors.find(error=>error.key===key);
  list.append(text('li',specialistError?specialistError.message:(label?label+': ':'')+searchText(messages[key]||'numberError')));
 }
 box.append(list);specialistFilters?.markErrors(specialistErrors);
}
function applyPropertySearch({focusError=false,push=true}={}){
 urlFilterErrors=[];const result=readPropertySearch();galleryCriteria=result.criteria;galleryErrors=result.errors;visibleProperties=12;renderGallery();
 if(galleryErrors.length){if(focusError){setSearchOpen(true);const invalid=document.querySelector('[form="property-search"][aria-invalid="true"],#property-search [aria-invalid="true"]');if(invalid?.closest('details'))invalid.closest('details').open=true;invalid?.focus();}return false;}
 writeGalleryUrl({mode:push?'push':'replace',property:''});return true;
}
function resetPropertySearch(){
 selectedCity=null;selectedLocality=null;urlFilterErrors=[];
 for(const [name,value]of Object.entries(FILTER_DEFAULTS))setFilterValue(name,value);
 cityPicker?.setValue('');localityPicker?.setValue('');category='all';previousPriceUnit=100000;specialistFilters?.reset();applyPropertySearch();
}
function showPropertyNotice(show){
 const box=document.querySelector('#property-link-notice');if(!box)return;
 box.hidden=!show;
 if(show){document.querySelector('#property-link-title').textContent=searchText('unavailableTitle');document.querySelector('#property-link-message').textContent=searchText('unavailableText');}
}
function showPropertyPhoto(){
 if(!activeProperty||!enabled('posterViewer')||!propertyVisible(activeProperty))return;
 const p=activeProperty,item=activePhotos[activePhoto],image=document.querySelector('#large-photo'),missing=document.querySelector('#photo-unavailable');
 image.hidden=!item;missing.hidden=!!item;missing.textContent=searchText('photoMissing');
 const zoom=document.querySelector('#zoom-property-photo');if(zoom){zoom.textContent=searchText(propertyZoomed?'fitPoster':'zoomPoster');zoom.setAttribute('aria-pressed',String(propertyZoomed));zoom.disabled=!item;document.querySelector('.property-zoom-stage').classList.toggle('is-zoomed',propertyZoomed);}
 if(item){image.src=item.src;image.alt=tr(item.alt)||tr(p.alt)||tr(p.caption);image.onerror=()=>{image.hidden=true;missing.hidden=false};}else image.removeAttribute('src');
 document.querySelector('#photo-caption').textContent=tr(p.caption)||tr(p.alt)||p.id;
 document.querySelector('#photo-count').textContent=activePhotos.length?(activePhoto+1)+' / '+activePhotos.length:'';
 document.querySelector('.photo-navigation').hidden=activePhotos.length<2;
 document.querySelector('#photo-prev').disabled=activePhoto===0;
 document.querySelector('#photo-next').disabled=activePhoto>=activePhotos.length-1;
 const status=document.querySelector('#photo-status');status.hidden=!['available','sold'].includes(p.status);status.textContent=searchText(p.status);status.className='property-status '+p.status;
 const details=document.querySelector('#photo-details');details.replaceChildren();
 for(const [label,value]of [['type',propertyType(p)],['location',propertyLocation(p)],['land',propertySize(p)],['price',propertyPrice(p)||searchText('priceUnknown')],['reference',p.id]]){
  if(!value)continue;const row=document.createElement('div'),valueNode=text('dd',value);if(label==='reference'){valueNode.className='property-fact-reference';valueNode.dir='ltr';}row.append(text('dt',searchText(label)),valueNode);details.append(row);
 }
 const specialist=document.querySelector('#photo-specialist-details');if(specialist){specialist.replaceChildren();for(const item of window.JSA_CATEGORIES?.formatDetails?.(C,p,lang)||[]){const row=document.createElement('div');row.append(text('dt',item.label),text('dd',item.value));specialist.append(row);}specialist.hidden=!specialist.children.length;}
 const likes=document.querySelector('#photo-likes');if(likes){likes.replaceChildren();mountLike(likes,p);}
 const total=secondaryPrice(p);document.querySelector('#photo-total').textContent=total;document.querySelector('#photo-total').hidden=!total;
 const description=tr(p.description);document.querySelector('#photo-description').textContent=description;document.querySelector('#photo-description').hidden=!description;
 const illustrative=['illustration','mixed'].includes(p.visualType);document.querySelector('#photo-illustration').hidden=!illustrative;
 document.querySelector('#photo-illustration').textContent=searchText('illustrationNote');
 const link=document.querySelector('#photo-whatsapp');link.hidden=!enabled('propertyEnquiry');link.href=propertyWhatsApp(p);link.dataset.propertyRef=p.id||propertyKey(p);link.dataset.propertyKey=propertyKey(p);link.textContent=searchText('whatsapp');
 document.querySelector('#photo-link').value=propertyUrl(p);
 document.querySelector('#close-photo').setAttribute('aria-label',searchText('closePoster'));document.title=(tr(p.caption)||p.id)+' | '+tr(C.brand);
}
function openProperty(p,{push=false,opener=null}={}){
 if(!propertyDialog||!enabled('posterViewer')||!propertyVisible(p))return false;
 const genuineOpen=!propertyDialog.open||propertyKey(activeProperty)!==propertyKey(p);
 if(opener){photoOpener=opener;propertyRestoreY=window.scrollY;}
 activeProperty=p;activePhotos=propertyPhotos(p);activePhoto=0;propertyZoomed=false;
 showPropertyNotice(false);document.querySelector('#photo-share-status').textContent='';document.querySelector('#photo-link').hidden=true;
 showPropertyPhoto();
 if(!propertyDialog.open){propertyDialog.showModal();document.querySelector('#close-photo').focus({preventScroll:true});}
 if(push)writeGalleryUrl({property:propertyKey(p),mode:'push',modalEntry:true});if(genuineOpen)trackPublicEvent('property_open',{propertyRef:p.id||propertyKey(p),propertyKey:propertyKey(p)});return true;
}
function closeProperty({historyBack=true}={}){
 activeProperty=null;activePhotos=[];if(propertyDialog?.open)propertyDialog.close();document.title=tr(C.labels.gallery)+' | '+tr(C.seo.title);
 if(historyBack&&window.history.state?.jsaModalEntry){if(navigation){if(navigation.leaveContext('property'))return;}else{window.history.back();return;}}
 writeGalleryUrl({property:'',mode:'replace'});showPropertyNotice(false);
}
function syncPropertyFromUrl(){
 if(!propertySearch)return;
 const requested=new URL(window.location.href).searchParams.get('property');
 if(!requested){activeProperty=null;activePhotos=[];if(propertyDialog?.open)propertyDialog.close();showPropertyNotice(false);return;}
 if(navigation&&enabled('pageProperties')){const plain=new URL(window.location.href);plain.searchParams.delete('property');navigation.ensureViewer('property',plain.href,{jsaGallery:true,jsaModalEntry:true,jsaVisibleProperties:visibleProperties});}
 const p=C.gallery.find(item=>propertyKey(item)===requested||(!item.uid&&String(item.id)===requested)||String(item.id)===requested);
 if(!p||!enabled('posterViewer')||!propertyVisible(p)){
  activeProperty=null;activePhotos=[];if(propertyDialog?.open)propertyDialog.close();showPropertyNotice(enabled('pageProperties'));return;
 }
 if(propertyDialog?.open&&propertyKey(activeProperty)===propertyKey(p)){activeProperty=p;activePhotos=propertyPhotos(p);activePhoto=Math.min(activePhoto,Math.max(0,activePhotos.length-1));showPropertyPhoto();showPropertyNotice(false);}
 else openProperty(p);
}
async function copyPropertyLink(){
 if(!activeProperty||!enabled('posterViewer'))return;
 const url=propertyUrl(activeProperty),status=document.querySelector('#photo-share-status'),input=document.querySelector('#photo-link');
 let copied=false;
 try{await navigator.clipboard.writeText(url);copied=true}catch(_){
  input.hidden=false;input.value=url;input.focus();input.select();
  try{copied=document.execCommand('copy')}catch(_){}
 }
 status.textContent=searchText(copied?'linkCopied':'copyFailed');if(copied)input.hidden=true;
}
async function shareProperty(){
 if(!activeProperty||!enabled('posterViewer'))return;
 const p=activeProperty;
 if(typeof navigator.share==='function'){
  try{await navigator.share({title:tr(p.caption)||p.id,text:propertyDetails(p),url:propertyUrl(p)});return}catch(error){if(error?.name==='AbortError')return;}
 }
 await copyPropertyLink();
}
function mountLike(container,p){try{if(enabled('propertyLikes')&&window.JSA_LIKES)window.JSA_LIKES.mount(container,{property:p,content:()=>C,lang:()=>lang});}catch(_){}}
function renderGallery(){
 const gallery=document.querySelector('#gallery');if(!gallery)return;
 if(!enabled('pageProperties')){gallery.replaceChildren();showPropertyNotice(false);return;}
 localizePropertySearch();refreshCategoryOptions();specialistFilters?.render();
 const result=readPropertySearch();galleryCriteria=result.criteria;galleryErrors=result.errors;
 if(!enabled('propertySearch'))setSearchOpen(false);renderSearchErrors();gallery.replaceChildren();
 const publicListings=C.gallery.filter(propertyVisible);
 const items=galleryErrors.length?[]:window.JSA_PROPERTY_SEARCH.filter(publicListings,galleryCriteria,{categories:C.categories,content:C}).filter(p=>!enabled('propertySearch')||!specialistFilters||specialistFilters.matches(p));lastResultCount=items.length;
 document.querySelector('#empty').hidden=publicListings.length>0;
 document.querySelector('#search-empty').hidden=!publicListings.length||!!items.length||!!galleryErrors.length;
 document.querySelector('#filter-status').textContent=galleryErrors.length?searchText('invalid'):lang==='ur'?items.length+' میں سے '+Math.min(visibleProperties,items.length)+' پراپرٹیز':Math.min(visibleProperties,items.length)+' of '+items.length+' properties';
 const hasPrice=galleryCriteria.minPrice!==null||galleryCriteria.maxPrice!==null,hasArea=galleryCriteria.minArea!==null||galleryCriteria.maxArea!==null;
 document.querySelector('#search-coverage').hidden=!(hasPrice||hasArea)||!publicListings.some(p=>(hasPrice&&!positiveNumber(priceIn(p,galleryCriteria.priceBasis||'total')))||(hasArea&&!positiveNumber(detailModel()?.areaIn(p,galleryCriteria.landUnit)??(p.landUnit===galleryCriteria.landUnit?p.landArea:null))));
 for(const p of items.slice(0,visibleProperties)){
  const figure=document.createElement('figure'),canOpen=enabled('posterViewer'),open=text(canOpen?'button':'div','','photo-open');
  if(canOpen)open.type='button';open.dataset.propertyId=propertyKey(p);if(canOpen)open.setAttribute('aria-label',searchText('openPoster')+': '+(tr(p.caption)||p.id));
  const photo=propertyPhotos(p)[0];
  if(photo){
   const image=document.createElement('img');image.src=photo.thumbnail||photo.src;image.alt=tr(photo.alt)||tr(p.alt)||tr(p.caption);image.loading='lazy';image.decoding='async';if(positiveNumber(photo.width)&&positiveNumber(photo.height)){image.width=photo.width;image.height=photo.height;}
   image.onerror=()=>{if(photo.thumbnail&&image.getAttribute('src')!==photo.src){image.src=photo.src;return;}image.remove();open.append(text('span',searchText('photoMissing'),'property-image-placeholder'));};open.append(image);
  }else open.append(text('span',searchText('photoMissing'),'property-image-placeholder'));
  if(canOpen)open.onclick=()=>openProperty(p,{push:true,opener:open});figure.append(open);
  const caption=document.createElement('figcaption'),badges=document.createElement('div');badges.className='property-card-badges';
  badges.append(text('span',searchText(p.status),'property-status '+p.status));
  if(p.transaction&&['sale','rent','lease'].includes(p.transaction))badges.append(text('span',searchText({sale:'forSale',rent:'forRent',lease:'forLease'}[p.transaction]),'property-transaction'));
  caption.append(badges,text('strong',tr(p.caption)||p.id,'property-card-title'));
  const location=propertyLocation(p);if(location)caption.append(text('p',location,'gallery-details property-location'));
  const size=propertySize(p),type=propertyType(p);if(size||type)caption.append(text('p',[size,type].filter(Boolean).join(' · '),'gallery-details'));
  caption.append(text('p',propertyPrice(p)||searchText('priceUnknown'),'property-demand'));
  const total=secondaryPrice(p);if(total)caption.append(text('p',total,'property-price-total'));
  if(['illustration','mixed'].includes(p.visualType))caption.append(text('span',searchText('illustration'),'property-illustration'));
  if(p.id)caption.append(text('p',searchText('reference')+': '+p.id,'property-reference'));
  const actions=document.createElement('div');actions.className='property-card-actions';
  if(canOpen){const details=text('button',searchText('details'),'property-details-button');details.type='button';details.onclick=()=>openProperty(p,{push:true,opener:details});actions.append(details);}
  mountLike(actions,p);
  if(enabled('propertyEnquiry')){const a=text('a',searchText('whatsapp'),'property-enquiry');a.href=propertyWhatsApp(p);a.target='_blank';a.rel='noopener noreferrer';a.dataset.feature='propertyEnquiry';a.dataset.propertyRef=p.id||propertyKey(p);a.dataset.propertyKey=propertyKey(p);actions.append(a);}
  caption.append(actions);figure.append(caption);gallery.append(figure);
 }
 const more=document.querySelector('#show-more-properties'),remaining=items.length-visibleProperties;more.hidden=remaining<=0;more.textContent=lang==='ur'?'مزید '+Math.min(12,Math.max(0,remaining))+' پراپرٹیز دکھائیں':'Show '+Math.min(12,Math.max(0,remaining))+' more';
 updateSearchDisclosure();
 try{window.JSA_LIKES?.refresh(C)}catch(_){}
 if(activeProperty&&propertyDialog?.open)showPropertyPhoto();
}
if(propertySearch){
 refreshCategoryOptions();
 const specialistContainer=document.querySelector('#property-category-field-list');if(specialistContainer&&window.JSA_CATEGORY_FILTERS)specialistFilters=window.JSA_CATEGORY_FILTERS.create({container:specialistContainer,content:()=>C,category:()=>category,language:()=>lang});
 installLocationInputs();hydrateSearchFromUrl();
 navigation?.registerContext('search',{preserveUrl:true,isOpen:()=>!searchPanel.hidden,open:()=>setSearchOpen(true,false,true),close:()=>setSearchOpen(false,true)});
 navigation?.registerContext('property',{urlManaged:true,dialog:propertyDialog,isOpen:()=>propertyDialog.open||new URL(location.href).searchParams.has('property'),open:()=>syncPropertyFromUrl(),close:()=>closeProperty()});
 navigation?.dialogButton(propertyDialog);
 searchToggle.onclick=()=>setSearchOpen(searchPanel.hidden,true);
 document.querySelector('#quick-property-sort').onclick=()=>{if(!enabled('propertySorting'))return;setSearchOpen(true);document.querySelector('#property-advanced-filters').open=true;filterField('sort').focus();};
 document.querySelector('#close-property-search').onclick=()=>setSearchOpen(false,true);
 searchPanel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!searchPanel.hidden){event.preventDefault();setSearchOpen(false,true)}});
 document.querySelector('#clear-collapsed-search').onclick=()=>{resetPropertySearch();searchToggle.focus({preventScroll:true})};
 propertySearch.addEventListener('submit',event=>{event.preventDefault();if(applyPropertySearch({focusError:true})){trackPublicEvent('search',{results:lastResultCount});setSearchOpen(false);focusSearchResults()}});
 propertySearch.addEventListener('reset',event=>{event.preventDefault();resetPropertySearch()});
 filterField('category').addEventListener('change',()=>{category=filterValue('category');specialistFilters?.render();applyPropertySearch()});
 filterField('sort').addEventListener('change',()=>applyPropertySearch());
 const budgetPreset=document.querySelector('#search-budget-preset');
 if(budgetPreset)budgetPreset.addEventListener('change',()=>{if(!budgetPreset.value)return;setFilterValue('minPrice','');setFilterValue('maxPrice',String(Number(budgetPreset.value)/Number(filterValue('priceUnit'))));});
 for(const name of ['minPrice','maxPrice'])filterField(name).addEventListener('input',()=>{if(budgetPreset)budgetPreset.value='';});
 filterField('priceUnit').addEventListener('change',()=>{const next=Number(filterValue('priceUnit'));if([1,100000,10000000].includes(next)){for(const name of ['minPrice','maxPrice']){const value=filterNumber(filterValue(name));if(value!==null&&Number.isFinite(value)){const amount=value*previousPriceUnit/next;setFilterValue(name,String(Number(amount.toPrecision(12))));}}previousPriceUnit=next;}if(budgetPreset?.value)setFilterValue('maxPrice',String(Number(budgetPreset.value)/next));});
 filterField('transaction').addEventListener('change',()=>{const basis={sale:'total',rent:'month',lease:'year'}[filterValue('transaction')];if(basis)setFilterValue('priceBasis',basis);refreshBudgetPresets();});
 filterField('priceBasis').addEventListener('change',refreshBudgetPresets);
 document.querySelector('#clear-empty-search').onclick=()=>{resetPropertySearch();focusSearchResults()};
 document.querySelector('#show-more-properties').onclick=()=>{const firstNew=visibleProperties;visibleProperties+=12;renderGallery();writeGalleryUrl();document.querySelectorAll('#gallery .photo-open')[firstNew]?.focus({preventScroll:true})};
 document.querySelector('#dismiss-property-link').onclick=()=>closeProperty({historyBack:false});
 document.querySelector('#copy-property-link').onclick=copyPropertyLink;
 document.querySelector('#share-property').onclick=shareProperty;
 document.querySelector('#zoom-property-photo').onclick=()=>{propertyZoomed=!propertyZoomed;showPropertyPhoto();};
 propertyDialog.addEventListener('cancel',event=>{event.preventDefault();closeProperty()});
 propertyDialog.addEventListener('close',()=>{const target=photoOpener?.isConnected?photoOpener:document.querySelector('#filter-status');if(target&&enabled('pageProperties'))target.focus({preventScroll:true});if(propertyRestoreY!==null)window.scrollTo({top:propertyRestoreY,behavior:'instant'});});
 propertyDialog.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)&&!event.target.matches('input,textarea,select')){const next=activePhoto+(event.key==='ArrowRight'?1:-1);if(next>=0&&next<activePhotos.length){event.preventDefault();activePhoto=next;propertyZoomed=false;showPropertyPhoto()}}});
 propertyDialog.addEventListener('click',event=>{if(event.target===propertyDialog){const r=propertyDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeProperty()}});
 window.addEventListener('popstate',event=>{if(navigation?.isContextTraversal(event))return;hydrateSearchFromUrl();render();syncPropertyFromUrl();});
 window.JSA_GALLERY=Object.freeze({refresh:()=>{renderGallery();syncPropertyFromUrl();},propertyUrl});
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
 document.title=(document.body.dataset.page==='owner'?tr(C.owner):document.body.dataset.page==='advertisements'?(lang==='ur'?'اشتہارات':'Advertisements'):tr(C.labels[document.body.dataset.page]))+' | '+tr(C.seo.title);
 document.querySelector('meta[name="description"]').content=tr(C.seo.description);
 // Keep browser-side metadata aligned too. Social fetchers receive these values
 // in the initial HTML from the Netlify preview handler, before JavaScript runs.
 const shareMeta=(attribute,key,value)=>{
  const matches=[...document.querySelectorAll('meta['+attribute+'="'+key+'"]')];
  if(value===null){matches.forEach(el=>el.remove());return;}
  const item=matches.shift()||document.createElement('meta');item.setAttribute(attribute,key);item.content=String(value);matches.forEach(el=>el.remove());if(!item.isConnected)document.head.append(item);
 };
 for(const [attribute,prefix]of [['property','og:'],['name','twitter:']]){
  shareMeta(attribute,prefix+'title',tr(C.seo.title));shareMeta(attribute,prefix+'description',tr(C.seo.description));
  shareMeta(attribute,prefix+'image',C.seo.shareImage?new URL(C.seo.shareImage,document.baseURI).href:null);
 }
 shareMeta('property','og:image:secure_url',null);
 const hasShareDimensions=Boolean(C.seo.shareImage)&&Number.isInteger(C.seo.shareImageWidth)&&Number.isInteger(C.seo.shareImageHeight)&&C.seo.shareImageWidth>0&&C.seo.shareImageHeight>0&&C.seo.shareImageWidth<=10000&&C.seo.shareImageHeight<=10000;
 shareMeta('property','og:image:width',hasShareDimensions?C.seo.shareImageWidth:null);shareMeta('property','og:image:height',hasShareDimensions?C.seo.shareImageHeight:null);
 shareMeta('property','og:image:type',C.seo.shareImage&&['image/jpeg','image/png','image/webp'].includes(C.seo.shareImageType)?C.seo.shareImageType:null);
 shareMeta('name','twitter:card',C.seo.shareImage?'summary_large_image':'summary');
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
 window.JSA_PUBLIC_CONTROLS.apply(C);syncPublicHeaderHeight();document.dispatchEvent(new CustomEvent('jsa:public-rendered',{detail:{content:C,lang}}));
}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function updateTheme(){const dark=root.dataset.theme==='dark';window.JSA_THEME.apply(root,C.appearance,dark?'dark':'light');const b=document.querySelector('#theme');b.textContent=(dark?'☀️ ':'🌙 ')+tr(C.labels[dark?'light':'dark']);b.setAttribute('aria-label',tr(C.labels[dark?'light':'dark']));b.setAttribute('aria-pressed',String(dark))}
document.querySelector('#language').onclick=()=>{if(!enabled('languageSwitch'))return;lang=lang==='en'?'ur':'en';root.lang=lang;root.dir=lang==='ur'?'rtl':'ltr';save('joyia-language',lang);render();if(propertySearch){writeGalleryUrl({property:activeProperty?propertyKey(activeProperty):undefined,modalEntry:!!window.history.state?.jsaModalEntry});syncPropertyFromUrl();}};
document.querySelector('#theme').onclick=()=>{if(!enabled('themeSwitch'))return;root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';save('joyia-theme',root.dataset.theme);updateTheme()};
const menuToggle=document.querySelector('#menu-toggle'),mainNav=document.querySelector('#main-navigation');
function setMenu(open,fromHistory=false){if(!menuToggle||!mainNav)return;if(!enabled('navigation'))open=false;document.documentElement.dataset.menuOpen=open?'true':'false';menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',lang==='ur'?(open?'مینو بند کریں':'مینو کھولیں'):(open?'Close menu':'Open menu'));if(!fromHistory){if(open)navigation?.enterContext('menu');else navigation?.leaveContext('menu');}}
if(menuToggle){setMenu(false,true);navigation?.registerContext('menu',{isOpen:()=>menuToggle.getAttribute('aria-expanded')==='true',open:()=>setMenu(true,true),close:()=>{setMenu(false);menuToggle.focus({preventScroll:true})}});menuToggle.onclick=()=>setMenu(menuToggle.getAttribute('aria-expanded')!=='true');document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menuToggle.getAttribute('aria-expanded')==='true'){setMenu(false);menuToggle.focus()}});document.addEventListener('click',e=>{if(menuToggle.getAttribute('aria-expanded')==='true'&&!mainNav.contains(e.target)&&!menuToggle.contains(e.target))setMenu(false)})}
const topButton=document.querySelector('#back-to-top');
function updateTopButton(){topButton.hidden=!enabled('backToTop')||!features.pageEnabled(C,document.body.dataset.page)||window.scrollY<300}
window.addEventListener('scroll',updateTopButton,{passive:true});
topButton.onclick=()=>{if(!enabled('backToTop'))return;window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const main=document.querySelector(features.pageEnabled(C,document.body.dataset.page)?'#main':'#page-unavailable');main.setAttribute('tabindex','-1');main.focus({preventScroll:true});main.addEventListener('blur',()=>main.removeAttribute('tabindex'),{once:true})};
const close=document.querySelector('#close-photo');if(close)close.onclick=()=>closeProperty();
const copy=document.querySelector('.copy-number');if(copy)copy.onclick=async()=>{if(!enabled('copyPhone'))return;let ok=false;try{await navigator.clipboard.writeText(C.phone);ok=true}catch(e){const t=document.createElement('textarea');t.value=C.phone;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();try{ok=document.execCommand('copy')}catch(e){}t.remove()}document.querySelector('#copy-status').textContent=tr(C.labels[ok?'copied':'copyFail']);copy.focus()};
document.querySelectorAll('[data-owner-label]').forEach(e=>e.textContent=lang==='ur'?'تعارف دیکھیں':'View profile');
const ownerDialog=document.querySelector('#owner-dialog'),ownerOpen=document.querySelector('#owner-open');
if(ownerDialog&&ownerOpen){ownerOpen.onclick=()=>{if(!enabled('ownerShortcut'))return;ownerDialog.showModal();renderContentImages(ownerDialog)};document.querySelector('#owner-close').onclick=()=>ownerDialog.close();ownerDialog.addEventListener('click',e=>{if(e.target===ownerDialog)ownerDialog.close()});}
if(ownerDialog)navigation?.watchDialog(ownerDialog,{afterOpen:()=>renderContentImages(ownerDialog)});
const ajtechDialog=document.querySelector('#ajtech-dialog');
const ajtechOpen=document.querySelector('#ajtech-open');
if(ajtechDialog&&ajtechOpen){
 const card=document.querySelector('#ajtech-card');
 ajtechOpen.onclick=()=>{if(!enabled('developer'))return;card.src='ajtech-card/index.html';ajtechDialog.showModal()};
 document.querySelector('#ajtech-close').onclick=()=>ajtechDialog.close();
 ajtechDialog.addEventListener('close',()=>{card.removeAttribute('src');ajtechOpen.focus()});
 ajtechDialog.addEventListener('click',event=>{if(event.target===ajtechDialog){const r=ajtechDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)ajtechDialog.close()}});
 navigation?.watchDialog(ajtechDialog,{beforeOpen:()=>{if(!card.hasAttribute('src'))card.src='ajtech-card/index.html'}});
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
 navigation?.watchDialog(memorialDialog,{afterOpen:()=>{renderContentImages(memorialDialog);syncMemorialAudio()}});
}
const prevPhoto=document.querySelector('#photo-prev'),nextPhoto=document.querySelector('#photo-next');if(prevPhoto){prevPhoto.onclick=()=>{if(activePhoto>0){activePhoto--;propertyZoomed=false;showPropertyPhoto()}};nextPhoto.onclick=()=>{if(activePhoto<activePhotos.length-1){activePhoto++;propertyZoomed=false;showPropertyPhoto()}}}

function renderConfirmedContent(){
 try{
  lang=root.lang;
  if(category!=='all'&&!C.categories.some(item=>item.id===category&&item.enabled!==false)){
   category='all';if(galleryCriteria)galleryCriteria.category='all';
  }
  render();
  syncPropertyFromUrl();
  syncMemorialAudio();
  updateTopButton();
  window.JSA_PUBLIC_CONTENT?.rendered();
 }catch(e){window.JSA_PUBLIC_CONTENT?.fail()}
}
document.addEventListener('jsa:content-updated',renderConfirmedContent);
renderConfirmedContent();
})().catch(()=>window.JSA_PUBLIC_CONTENT?.fail());
