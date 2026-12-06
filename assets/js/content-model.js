/* Shared content defaults and validation. Database RLS, not this file, enforces access. */
(()=>{
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const bi=(en='',ur='')=>({en,ur});
const landUnits=['acre','kanal','marla','sqft','sqm'];
function validatePropertySearch(p){
 const ref=p.id||'property';
 for(const [key,label] of [['pricePkr','Total price in PKR'],['landArea','Land area']]){
  const value=p[key];
  if(value!==undefined&&value!==null&&(typeof value!=='number'||!Number.isFinite(value)||value<=0))throw Error(label+' must be a positive number for '+ref+'. / قیمت اور رقبہ درست مثبت عدد میں لکھیں۔');
 }
 const unit=p.landUnit===undefined?'':p.landUnit;
 if(typeof unit!=='string'||(unit&&!landUnits.includes(unit)))throw Error('Choose a valid area unit for '+ref+'. / رقبے کی درست اکائی منتخب کریں۔');
 if((p.landArea!==undefined&&p.landArea!==null)!==Boolean(unit))throw Error('Enter both land area and its unit, or leave both blank, for '+ref+'. / رقبہ اور اکائی دونوں درج کریں یا دونوں خالی چھوڑیں۔');
}
function normalize(input){
 window.JSA_FEATURES?.validate(input);
 // Check before JSON cloning, which would otherwise turn NaN/Infinity into null.
 if(Array.isArray(input.gallery))for(const p of input.gallery)if(p&&typeof p==='object')validatePropertySearch(p);
 const c=clone(input);
 if(Array.isArray(c.gallery))for(const p of c.gallery)if(p&&typeof p==='object'){p.pricePkr??=null;p.landArea??=null;if(p.landUnit===undefined)p.landUnit='';}
 c.categories??=['plots','houses','shops','agricultural'].map(id=>({id,name:clone(c.labels[id])}));
 c.navigation??=[{id:'home',label:clone(c.labels.home),url:'index.html',visible:true},{id:'gallery',label:clone(c.labels.gallery),url:'gallery.html',visible:true},{id:'contact',label:clone(c.labels.contact),url:'contact.html',visible:true}];
 c.labels.office??=bi('Our office','ہمارا دفتر');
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
function safeUrl(value,kind='link'){
 if(typeof value!=='string')return false;
 if(!value)return true;
 if(/[\u0000-\u0020\\]/.test(value))return false;
 if(kind==='image')return /^https:\/\//i.test(value)||/^assets\/images\/[\w./%-]+$/i.test(value);
 if(kind==='audio')return /^https:\/\//i.test(value)||/^assets\/audio\/[\w./%-]+$/i.test(value);
 return /^(https?:\/\/|mailto:|tel:)/i.test(value)||/^(?:index|gallery|owner|contact|office)\.html(?:#[\w-]+)?$/.test(value)||/^#[\w-]+$/.test(value);
}
function validate(c){
 window.JSA_FEATURES?.validate(c);
 window.JSA_THEME?.validate(c.appearance);
 const fail=m=>{throw new Error(m)};
 for(const k of ['brand','owner','headline','intro','labels','developer','remembrance'])if(!c[k]||typeof c[k]!=='object')fail('Missing content section: '+k);
 for(const k of ['services','sizes','steps','faq','gallery','categories','navigation'])if(!Array.isArray(c[k]))fail('Invalid list: '+k);
 if(c.remembrance.counters.length!==4||!c.remembrance.tracks.length)fail('Keep four memorial counters and at least one audio track.');
 const ids=new Set();for(const p of c.gallery){if(!p.id||ids.has(p.id))fail('Each property needs a unique reference.');ids.add(p.id);if(!['available','sold'].includes(p.status))fail('Choose Available or Sold for '+p.id);if(!c.categories.some(x=>x.id===p.category))fail('Choose a valid category for '+p.id);const photos=p.photos?.length?p.photos:[p.src];if(!photos.length||photos.some(x=>!x||!safeUrl(typeof x==='string'?x:x.src,'image')))fail('Add a valid photo for '+p.id);validatePropertySearch(p)}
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
 const imageKeys=new Set(['logo','portrait','poster','heroImage','image','icon','shareImage']);
 const linkKeys=new Set(['call','whatsapp','tiktok','directions','portfolio','github','linkedin','connect','url','hadithUrl']);
 function walk(v,path=[]){if(v===null||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))fail('Invalid field');if(typeof x==='string'){
  if(x.length>20000)fail('Text is too long: '+k);
  if(imageKeys.has(k)&&!(k==='icon'&&(path[0]==='services'||path[0]==='whatsappButton'))&&!safeUrl(x,'image'))fail('Invalid image URL: '+k);
  if(linkKeys.has(k)&&!safeUrl(x))fail('Invalid link: '+k);
  if(k==='src'&&!safeUrl(x,path.includes('tracks')?'audio':'image'))fail('Invalid media URL');
 }else walk(x,[...path,k])}}
 walk(c);return c;
}
window.JSA_MODEL={normalize,validate,safeUrl,clone,bi};
})();
