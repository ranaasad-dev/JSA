/* Shared content defaults and validation. Database RLS, not this file, enforces access. */
(()=>{
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const bi=(en='',ur='')=>({en,ur});
const landUnits=['acre','kanal','marla','sqft','sqm'];
const priceBases=['total','acre','kanal','marla','month','year'];
const marlaSizes=[225,250,272.25];
// Compare references without changing saved legacy display values. The fallback
// also protects imports when a cached page has not loaded the new helper yet.
function propertyIdentityKey(value){
 if(window.JSA_PROPERTY_DETAILS?.referenceKey)return window.JSA_PROPERTY_DETAILS.referenceKey(value);
 return typeof value==='string'?value.normalize('NFKC').trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0)).replace(/[\p{Dash_Punctuation}\u2212\s]+/gu,'').toUpperCase():'';
}
function referenceReservationOwners(entries){
 if(!Array.isArray(entries)||entries.length>10000)throw Error('Property reference reservations must be a list of at most 10000 entries. / محفوظ حوالوں کی فہرست درست نہیں۔');
 const owners=new Map();
 for(const entry of entries){
  if(!entry||typeof entry!=='object'||Array.isArray(entry)||typeof entry.reference!=='string'||typeof entry.propertyKey!=='string'||!entry.reference.trim()||!entry.propertyKey.trim())throw Error('Each reference reservation needs its original reference and property key. / محفوظ حوالہ اور پراپرٹی کی شناخت دونوں ضروری ہیں۔');
  const reference=propertyIdentityKey(entry.reference),owner=propertyIdentityKey(entry.propertyKey);
  if(!reference||!owner)throw Error('A reference reservation has an empty reference or property key. / محفوظ حوالہ یا پراپرٹی کی شناخت خالی ہے۔');
  if(owners.has(reference)&&owners.get(reference)!==owner)throw Error('Each property needs a unique reference. A reserved reference belongs to more than one property. / محفوظ حوالہ مختلف پراپرٹیز کے لیے استعمال نہیں ہو سکتا۔');
  owners.set(reference,owner);
 }
 return owners;
}
function seedReferenceReservations(c){
 const entries=c.propertySettings.referenceReservations??=[];
 const owners=referenceReservationOwners(entries);
 for(const p of c.gallery||[]){
  if(!p||typeof p!=='object'||typeof p.id!=='string'||!p.id.trim())continue;
  const propertyKey=typeof p.uid==='string'&&p.uid.trim()?p.uid:p.id;
  const reference=propertyIdentityKey(p.id),owner=propertyIdentityKey(propertyKey);
  if(!reference||!owner)continue; // The normal listing validator reports invalid IDs.
  if(owners.has(reference)){
   if(owners.get(reference)!==owner)throw Error('Each property needs a unique reference. This reference is reserved for a different property. / یہ حوالہ پہلے کسی دوسری پراپرٹی کے لیے محفوظ ہے۔');
   continue;
  }
  if(entries.length>=10000)throw Error('The property reference reservation limit is reached. Keep the draft and contact the site administrator. / محفوظ حوالوں کی حد پوری ہو گئی ہے۔ مسودہ محفوظ رکھیں اور ایڈمن سے رابطہ کریں۔');
  entries.push({reference:p.id,propertyKey});owners.set(reference,owner);
 }
}
function referenceHighwater(c,start=1){
 let next=Math.max(start,c.propertySettings?.nextReference||1);
 for(const p of c.gallery||[]){
  const match=typeof p?.id==='string'?/^JEA-(\d+)$/i.exec(p.id):null;
  if(match){const number=Number(match[1]);if(Number.isSafeInteger(number)&&number<Number.MAX_SAFE_INTEGER)next=Math.max(next,number+1);}
 }
 return next;
}
function validatePropertySettings(settings){
 if(settings===undefined)return;
 if(!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('Invalid property settings. / پراپرٹی کی ترتیبات درست نہیں۔');
 if(settings.defaultMarlaSqft!==undefined&&settings.defaultMarlaSqft!==null&&!marlaSizes.includes(settings.defaultMarlaSqft))throw Error('Choose a valid default Marla convention. / مرلہ کی درست پیمائش منتخب کریں۔');
 if(settings.nextReference!==undefined&&(!Number.isSafeInteger(settings.nextReference)||settings.nextReference<1))throw Error('Invalid next property reference. / اگلا حوالہ نمبر درست نہیں۔');
 if(settings.referenceReservations!==undefined)referenceReservationOwners(settings.referenceReservations);
 if(settings.serviceCities!==undefined&&(!Array.isArray(settings.serviceCities)||settings.serviceCities.length>1000||settings.serviceCities.some(city=>typeof city!=='string'||!city.trim()||city.length>200)))throw Error('Service cities must be a list of city IDs or names. / سروس کے شہروں کی فہرست درست نہیں۔');
 if(settings.customLocations!==undefined){
  if(!Array.isArray(settings.customLocations)||settings.customLocations.length>1000)throw Error('Invalid custom locations. / اضافی مقامات درست نہیں۔');
  const validName=name=>typeof name==='string'||name&&typeof name==='object'&&!Array.isArray(name)&&['en','ur'].every(key=>name[key]===undefined||typeof name[key]==='string');
  for(const place of settings.customLocations){
   if(!place||typeof place!=='object'||Array.isArray(place))throw Error('Each custom location must be an object.');
   for(const key of ['id','cityId','province','kind'])if(place[key]!==undefined&&typeof place[key]!=='string')throw Error('Invalid custom location '+key+'.');
   for(const key of ['city','district','name'])if(place[key]!==undefined&&!validName(place[key]))throw Error('Invalid custom location name.');
   if(place.aliases!==undefined&&(!Array.isArray(place.aliases)||place.aliases.length>100||place.aliases.some(alias=>typeof alias!=='string'||alias.length>200)))throw Error('Invalid custom location aliases.');
   if(place.localities!==undefined&&(!Array.isArray(place.localities)||place.localities.length>1000||place.localities.some(locality=>typeof locality!=='string'&&(!locality||typeof locality!=='object'||Array.isArray(locality)))))throw Error('Invalid custom localities.');
  }
 }
}
function validatePropertySearch(p){
 const ref=p.id||'property';
 for(const [key,label] of [['pricePkr','Total price in PKR'],['ratePkr','Asking rate in PKR'],['landArea','Land area']]){
  const value=p[key];
  if(value!==undefined&&value!==null&&(typeof value!=='number'||!Number.isFinite(value)||value<=0))throw Error(label+' must be a positive number for '+ref+'. / قیمت اور رقبہ درست مثبت عدد میں لکھیں۔');
 }
 const unit=p.landUnit===undefined?'':p.landUnit;
 if(typeof unit!=='string'||(unit&&!landUnits.includes(unit)))throw Error('Choose a valid area unit for '+ref+'. / رقبے کی درست اکائی منتخب کریں۔');
 if((p.landArea!==undefined&&p.landArea!==null)!==Boolean(unit))throw Error('Enter both land area and its unit, or leave both blank, for '+ref+'. / رقبہ اور اکائی دونوں درج کریں یا دونوں خالی چھوڑیں۔');
 if(p.marlaSqft!==undefined&&p.marlaSqft!==null&&!marlaSizes.includes(p.marlaSqft))throw Error('Invalid Marla convention for '+ref+'.');
 if(p.transaction!==undefined&&!['sale','rent','lease'].includes(p.transaction))throw Error('Choose Sale, Rent or Lease for '+ref+'.');
 if(p.priceBasis!==undefined&&!priceBases.includes(p.priceBasis))throw Error('Choose a valid price basis for '+ref+'.');
 if((p.transaction===undefined||p.transaction==='sale')&&['month','year'].includes(p.priceBasis))throw Error('Monthly or yearly prices require Rent or Lease for '+ref+'.');
 if(p.draft===true||p.isDraft===true||p.publicationStatus==='draft'||p.visibility==='draft'||p.status==='draft')throw Error('Keep unpublished property drafts outside public website content. / غیر شائع شدہ پراپرٹی کا مسودہ پبلک مواد میں شامل نہ کریں۔');
 if(window.JSA_PROPERTY_DETAILS){const issues=window.JSA_PROPERTY_DETAILS.validateListing(p);if(issues.length)throw Error(ref+': '+issues[0].messageEn+' / '+issues[0].messageUr);}
}
function normalize(input){
 window.JSA_FEATURES?.validate(input);
 validatePropertySettings(input.propertySettings);
 // Check before JSON cloning, which would otherwise turn NaN/Infinity into null.
 if(Array.isArray(input.gallery))for(const p of input.gallery)if(p&&typeof p==='object')validatePropertySearch(p);
 const c=clone(input);
 if(Array.isArray(c.gallery))c.gallery=c.gallery.map(p=>{if(!p||typeof p!=='object')return p;if(window.JSA_PROPERTY_DETAILS)return window.JSA_PROPERTY_DETAILS.normalizeProperty(p);p.pricePkr??=null;p.landArea??=null;if(p.landUnit===undefined)p.landUnit='';return p;});
 c.propertySettings??={};
 c.propertySettings.defaultMarlaSqft??=null;
 c.propertySettings.serviceCities??=[];
 c.propertySettings.customLocations??=[];
 // Never recycle a short reference after removal. The UUID is a separate stable key.
 c.propertySettings.nextReference=referenceHighwater(c);
 seedReferenceReservations(c);
 c.categories??=['plots','houses','shops','agricultural'].map(id=>({id,name:clone(c.labels[id])}));
 if(window.JSA_CATEGORIES){c.categories=window.JSA_CATEGORIES.normalizeCategories(c.categories,c.propertySettings.categorySchemaVersion!==1);c.propertySettings.categorySchemaVersion=1;window.JSA_CATEGORIES.normalizePostCollections(c);}
 c.navigation??=[{id:'home',label:clone(c.labels.home),url:'index.html',visible:true},{id:'gallery',label:clone(c.labels.gallery),url:'gallery.html',visible:true},{id:'contact',label:clone(c.labels.contact),url:'contact.html',visible:true}];
 c.labels.office??=bi('Our office','ہمارا دفتر');
 c.labels.advertisements??=bi('Advertisements','اشتہارات');
 if(c.posterCollectionsVersion!==1){if(!c.navigation.some(x=>x.id==='advertisements'||x.url==='advertisements.html'))c.navigation.push({id:'advertisements',label:bi('Advertisements','اشتہارات'),url:'advertisements.html',visible:true});c.posterCollectionsVersion=1;}
 c.office??={title:bi('Visit our office','ہمارے دفتر تشریف لائیں'),intro:bi('Get in touch with Joyia Estate Advisor for property enquiries.','پراپرٹی سے متعلق معلومات کے لیے جویہ اسٹیٹ ایڈوائزر سے رابطہ کریں۔'),photos:[]};
 c.office.title??=bi('Visit our office','ہمارے دفتر تشریف لائیں'); c.office.intro??=bi(); c.office.photos??=[];
 c.office.schedule??={enabled:false,days:bi('',''),opening:'',closing:'',showClock:true};
 c.office.weekly??={enabled:false,days:['mon','tue','wed','thu','fri','sat','sun'].map(id=>({id,status:'unset',opening:'',closing:''}))};
 if(!c.navigation.some(x=>x.id==='office'||x.url==='office.html'))c.navigation.push({id:'office',label:bi('Our office','ہمارا دفتر'),url:'office.html',visible:true});
 c.appearance??={defaultTheme:'light',defaultLanguage:'en',accent:'#dbb765'};
 c.appearance.brandColor??='#072b49';
 c.appearance.font??='classic';
 c.appearance.fontSize??=17;
 c.appearance.headingStyle??='bold';
 c.socialLinks??=c.tiktok?[{platform:'tiktok',url:c.tiktok,visible:true}]:[];
 c.appearance.palette??='custom';
 c.whatsappButton??={visible:true,shape:'pill',icon:'whatsapp',color:'#176044',position:'right'};
 c.appearance.menuLayout??='horizontal';
 c.profileDetails??=[];
 c.announcement??={enabled:false,headline:{en:'Announcements',ur:'اعلانات'},text:{en:'Welcome to Joyia Estate Advisor',ur:'جویہ اسٹیٹ ایڈوائزر میں خوش آمدید'},speed:25};
 c.developer.card??={name:'Rana Asad Arshad',role:'Aspiring Data Analyst · Developer · Creative Designer',education:'BS Computer Science · Superior University',intro:'Building useful websites, data projects, and professional posters & banners.',email:'ajtech.dev17@gmail.com',portfolio:'https://ranaasad-dev.github.io/rana_Asad_Portfolio/',whatsapp:'https://wa.me/923401640693',linkedin:'https://www.linkedin.com/in/rana-asad-arshad-pk',github:'https://github.com/ranaasad-dev',image:'assets/images/ajtech-profile.webp'};
 c.seo??={title:clone(c.brand),description:clone(c.intro),shareImage:'assets/images/share-preview.jpg'};
 c.email??='';
 c.ownerBio??=bi();
 c.developer.connect??='https://ranaasad-dev.github.io/ajtech-connect/';
 c.remembrance.icon??='assets/images/memorial-icon.png';
 c.remembrance.arabicVerse??='كُلُّ نَفْسٍ ذَائِقَةُ الْمَوْتِ ۖ ثُمَّ إِلَيْنَا تُرْجَعُونَ';
 c.remembrance.arabicPrayer??='إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ';
 c.remembrance.hadithUrl??='https://sunnah.com/muslim:1631';
 window.JSA_THEME?.normalize(c.appearance);
 window.JSA_FEATURES?.normalize(c);
 return c;
}
// Restoring an older backup must not free references used after that backup.
// Only identity reservations and the automatic highwater are merged from sources;
// pending edits to all other fields remain those of the requested next snapshot.
// This is intentionally not full publish validation: recovery may contain work
// that the administrator still needs to complete before Publish.
function preserveReferenceReservations(next,...sources){
 const result=normalize(next),merged=[],owners=new Map();
 let highwater=result.propertySettings.nextReference;
 const merge=entries=>{
  referenceReservationOwners(entries);
  for(const entry of entries){
   const reference=propertyIdentityKey(entry.reference),owner=propertyIdentityKey(entry.propertyKey);
   if(owners.has(reference)){
    if(owners.get(reference)!==owner)throw Error('Each property needs a unique reference. This backup reuses a reference belonging to another property. / یہ بیک اپ دوسری پراپرٹی کا محفوظ حوالہ دوبارہ استعمال کر رہا ہے۔');
    continue;
   }
   if(merged.length>=10000)throw Error('The property reference reservation limit is reached. The backup was not merged. / محفوظ حوالوں کی حد پوری ہو گئی ہے۔ بیک اپ شامل نہیں ہوا۔');
   merged.push(clone(entry));owners.set(reference,owner);
  }
 };
 merge(result.propertySettings.referenceReservations);
 for(const source of sources){
  if(source===null||source===undefined)continue;
  if(typeof source!=='object'||Array.isArray(source))throw Error('Reference reservation sources must be content snapshots.');
  validatePropertySettings(source.propertySettings);
  if(source.gallery!==undefined&&!Array.isArray(source.gallery))throw Error('The saved reference source has an invalid property gallery.');
  const snapshot={propertySettings:clone(source.propertySettings||{}),gallery:clone(source.gallery||[])};
  seedReferenceReservations(snapshot);
  merge(snapshot.propertySettings.referenceReservations);
  highwater=referenceHighwater(snapshot,highwater);
 }
 result.propertySettings.referenceReservations=merged;
 result.propertySettings.nextReference=highwater;
 return result;
}
function safeUrl(value,kind='link'){
 if(typeof value!=='string')return false;
 if(!value)return true;
 if(/[\u0000-\u0020\\]/.test(value))return false;
 if(kind==='image')return /^https:\/\//i.test(value)||/^assets\/images\/[\w./%-]+$/i.test(value);
 if(kind==='audio')return /^https:\/\//i.test(value)||/^assets\/audio\/[\w./%-]+$/i.test(value);
 return /^(https?:\/\/|mailto:|tel:)/i.test(value)||/^(?:index|gallery|owner|contact|office|advertisements)\.html(?:#[\w-]+)?$/.test(value)||/^#[\w-]+$/.test(value);
}
function validate(c){
 window.JSA_FEATURES?.validate(c);
 window.JSA_THEME?.validate(c.appearance);
 const fail=m=>{throw new Error(m)};
 validatePropertySettings(c.propertySettings);
 if(c.propertyDrafts!==undefined)fail('Private property drafts must not be included in public content.');
 if(c.posterDrafts!==undefined)fail('Private poster drafts must not be included in public content.');
 if(window.JSA_CATEGORIES){window.JSA_CATEGORIES.validateCategories(c.categories);window.JSA_CATEGORIES.validatePostCollections(c,url=>safeUrl(url,'image'));}
 for(const k of ['brand','owner','headline','intro','labels','developer','remembrance'])if(!c[k]||typeof c[k]!=='object')fail('Missing content section: '+k);
 for(const k of ['services','sizes','steps','faq','gallery','categories','navigation'])if(!Array.isArray(c[k]))fail('Invalid list: '+k);
 if(c.remembrance.counters.length!==4||!c.remembrance.tracks.length)fail('Keep four memorial counters and at least one audio track.');
 const ids=new Set(),uids=new Set(),identityOwners=new Map();
 const reservedOwners=c.propertySettings?.referenceReservations===undefined?null:referenceReservationOwners(c.propertySettings.referenceReservations);
 for(const [index,p]of c.gallery.entries()){
  if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.id!=='string'||!p.id.trim())fail('Each property needs a unique reference.');
  const reference=propertyIdentityKey(p.id);
  if(!reference||ids.has(reference))fail('Each property needs a unique reference. Letter case, spaces and hyphens do not make a different reference.');
  ids.add(reference);
  if(p.uid!==undefined){
   if(typeof p.uid!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.uid)||uids.has(p.uid.toLowerCase()))fail('Each permanent property ID must be a unique UUID.');
   uids.add(p.uid.toLowerCase());
  }
  for(const identity of [reference,...(p.uid?[propertyIdentityKey(p.uid)]:[])]){
   if(identityOwners.has(identity)&&identityOwners.get(identity)!==index)fail('Each property needs a unique reference. A reference cannot match another property\'s permanent ID.');
   identityOwners.set(identity,index);
  }
  if(reservedOwners&&reservedOwners.get(reference)!==propertyIdentityKey(p.uid||p.id))fail('Each property needs its own unique reference reservation. Review the reference before publishing. / شائع کرنے سے پہلے پراپرٹی کا منفرد محفوظ حوالہ چیک کریں۔');
  if(!['available','sold'].includes(p.status))fail('Choose Available or Sold for '+p.id);
  if(!c.categories.some(x=>x.id===p.category))fail('Choose a valid category for '+p.id);
  const photos=p.photos?.length?p.photos:[p.src];
  if(!photos.length||photos.some(x=>!x||!safeUrl(typeof x==='string'?x:x.src,'image')||(typeof x==='object'&&x.thumbnail!==undefined&&x.thumbnail!==''&&!safeUrl(x.thumbnail,'image'))))fail('Add a valid photo for '+p.id);
  validatePropertySearch(p);
  if(window.JSA_CATEGORIES){const errors=window.JSA_CATEGORIES.validateDetails(window.JSA_CATEGORIES.getCategory(c,p.category),p.details);if(errors.length)fail(p.id+': '+errors[0].messageEn)}
 }
 const cats=new Set();for(const cat of c.categories){if(!/^[a-z0-9-]+$/.test(cat.id)||cat.id==='all'||cats.has(cat.id))fail('Category IDs must be unique lowercase words without spaces.');cats.add(cat.id)}
 if(!c.office.schedule || typeof c.office.schedule.enabled!=='boolean' || typeof c.office.schedule.showClock!=='boolean' || !c.office.schedule.days || typeof c.office.schedule.days.en!=='string' || typeof c.office.schedule.days.ur!=='string' || ![c.office.schedule.opening,c.office.schedule.closing].every(t=>typeof t==='string' && (!t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) || (c.office.schedule.enabled && (!c.office.schedule.opening || !c.office.schedule.closing)))fail('Please enter valid office opening and closing times.');
 if(!c.office.weekly || typeof c.office.weekly.enabled!=='boolean' || !Array.isArray(c.office.weekly.days) || c.office.weekly.days.length!==7 || c.office.weekly.days.some((d,i)=>!d || d.id!==['mon','tue','wed','thu','fri','sat','sun'][i] || !['unset','open','closed'].includes(d.status) || ![d.opening,d.closing].every(t=>typeof t==='string' && (!t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) || (c.office.weekly.enabled && d.status==='open' && (!d.opening||!d.closing))))fail('Check the weekly office hours.');
 if(!Array.isArray(c.office.photos)||c.office.photos.some(p=>!p||typeof p.image!=='string'||!p.image||!safeUrl(p.image,'image')))fail('Each office photo needs a valid image.');
 if(!c.navigation.some(x=>x.visible))fail('Keep at least one menu link visible.');
 if(!c.whatsappButton||typeof c.whatsappButton.visible!=='boolean'||!['pill','round','square'].includes(c.whatsappButton.shape)||!['whatsapp','phone','text'].includes(c.whatsappButton.icon)||!['left','right'].includes(c.whatsappButton.position)||!/^#[0-9a-f]{6}$/i.test(c.whatsappButton.color))fail('Invalid WhatsApp button settings.');
 if(!['horizontal','vertical','menu'].includes(c.appearance.menuLayout)||!Array.isArray(c.profileDetails))fail('Invalid profile or menu settings.');
 if(!Number.isFinite(Number(c.appearance.fontSize))||Number(c.appearance.fontSize)<14||Number(c.appearance.fontSize)>22||!['bold','elegant'].includes(c.appearance.headingStyle))fail('Font settings are invalid.');
 if(!Array.isArray(c.socialLinks)||c.socialLinks.some(x=>!['tiktok','facebook','instagram','youtube','linkedin','x'].includes(x.platform)||!/^https:\/\//i.test(x.url)||!safeUrl(x.url)))fail('Social media links must be valid HTTPS links.');
 if(!Number.isFinite(Number(c.announcement.speed)) || Number(c.announcement.speed)<5 || Number(c.announcement.speed)>120)fail('Announcement speed must be between 5 and 120 seconds.');
 if(!/^#[0-9a-f]{6}$/i.test(c.appearance.brandColor)||!['classic','modern'].includes(c.appearance.font))fail('Invalid brand colour or font.');
 if(!['light','dark'].includes(c.appearance.defaultTheme)||!['en','ur'].includes(c.appearance.defaultLanguage)||!/^#[0-9a-f]{6}$/i.test(c.appearance.accent))fail('Invalid appearance settings.');
 const imageKeys=new Set(['logo','portrait','poster','heroImage','image','icon','shareImage','thumbnail']);
 const linkKeys=new Set(['call','whatsapp','tiktok','directions','portfolio','github','linkedin','connect','url','hadithUrl']);
 function walk(v,path=[]){if(v===null||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))fail('Invalid field');if(typeof x==='number'&&!Number.isFinite(x))fail('Invalid numeric value: '+k);if(typeof x==='string'){
  if(x.length>20000)fail('Text is too long: '+k);
  if(imageKeys.has(k)&&!(k==='icon'&&(path[0]==='services'||path[0]==='whatsappButton'))&&!safeUrl(x,'image'))fail('Invalid image URL: '+k);
  if(linkKeys.has(k)&&!safeUrl(x))fail('Invalid link: '+k);
  if(k==='src'&&!safeUrl(x,path.includes('tracks')?'audio':'image'))fail('Invalid media URL');
 }else walk(x,[...path,k])}}
 walk(c);return c;
}
window.JSA_MODEL={normalize,validate,preserveReferenceReservations,safeUrl,clone,bi};
})();
