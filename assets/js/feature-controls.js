/* Shared public-feature preferences. These are presentation controls, not authorization. */
((scope) => {
  'use strict';
  const bi = (en, ur) => Object.freeze({ en, ur });
  const groups = Object.freeze([
    {id:'pages', label:bi('Website & pages','ویب سائٹ اور صفحات'), description:bi('Choose which public pages visitors can open.','منتخب کریں کہ زائرین کون سے صفحات دیکھ سکتے ہیں۔')},
    {id:'appearance', label:bi('Menu & shared features','مینو اور مشترکہ فیچرز'), description:bi('Controls used throughout the public website.','پبلک ویب سائٹ پر استعمال ہونے والے مشترکہ کنٹرولز۔')},
    {id:'home', label:bi('Homepage sections','ہوم پیج کے حصے'), description:bi('Show the sections needed on your homepage.','ہوم پیج پر اپنی ضرورت کے حصے دکھائیں۔')},
    {id:'properties', label:bi('Properties & search','پراپرٹیز اور تلاش'), description:bi('Choose listings, search tools and enquiry actions.','پراپرٹیز، تلاش اور رابطے کے بٹن منتخب کریں۔')},
    {id:'advertisements', label:bi('Advertisements','اشتہارات'), description:bi('Manage advertising posters and their enquiry actions.','اشتہاری پوسٹر اور ان کے رابطے کے بٹن منتخب کریں۔')},
    {id:'contact', label:bi('Contact & floating buttons','رابطہ اور فلوٹنگ بٹن'), description:bi('Manage the ways visitors contact your business.','زائرین کے کاروبار سے رابطہ کرنے کے طریقے منتخب کریں۔')},
    {id:'owner', label:bi('Owner profile','مالک کا تعارف'), description:bi('Choose the visible parts of the owner profile.','مالک کے تعارف کے دکھائی دینے والے حصے منتخب کریں۔')},
    {id:'office', label:bi('Office information','دفتر کی معلومات'), description:bi('Control office photos, opening hours and the clock.','دفتر کی تصاویر، اوقات اور گھڑی کو کنٹرول کریں۔')},
    {id:'memorial', label:bi('Memorial & prayer','یادِ رفتگاں اور دعا'), description:bi('Choose the memorial features visitors can use.','یادِ رفتگاں کے فیچرز منتخب کریں۔')}
  ].map(Object.freeze));
  function entry(key, group, en, ur, detailEn, detailUr, parents=[], aliasPath=null, defaultValue=true) {
    return Object.freeze({
      key, group, label:bi(en,ur), description:bi(detailEn,detailUr),
      parents:Object.freeze(key==='siteEnabled'?[]:['siteEnabled',...parents]),
      ...(aliasPath?{aliasPath:Object.freeze(aliasPath)}:{}), defaultValue
    });
  }
  const catalog = Object.freeze([
    entry('siteEnabled','pages','Public website','پبلک ویب سائٹ','Turn off public content temporarily. Admin remains available.','پبلک مواد عارضی طور پر بند کریں۔ ایڈمن دستیاب رہے گا۔'),
    entry('pageHome','pages','Home page','ہوم پیج','Allow visitors to open the homepage.','زائرین کو ہوم پیج کھولنے دیں۔'),
    entry('pageProperties','pages','Properties page','پراپرٹیز کا صفحہ','Show the property listings page and its links.','پراپرٹیز کا صفحہ اور اس کے لنک دکھائیں۔'),
    entry('pageAdvertisements','pages','Advertisements page','اشتہارات کا صفحہ','Show published business and promotional posters.','شائع شدہ کاروباری اور تشہیری پوسٹر دکھائیں۔'),
    entry('pageOwner','pages','Owner profile page','مالک کے تعارف کا صفحہ','Show the owner profile page and its links.','مالک کے تعارف کا صفحہ اور اس کے لنک دکھائیں۔'),
    entry('pageContact','pages','Contact page','رابطے کا صفحہ','Show the dedicated contact page.','رابطے کی تفصیلات والا صفحہ دکھائیں۔'),
    entry('pageOffice','pages','Office page','دفتر کا صفحہ','Show the office page and its links.','دفتر کا صفحہ اور اس کے لنک دکھائیں۔'),
    entry('navigation','appearance','Navigation menu','نیویگیشن مینو','Show the public page menu.','پبلک صفحات کا مینو دکھائیں۔'),
    entry('languageSwitch','appearance','Urdu / English button','اردو / انگریزی بٹن','Let visitors switch the public website language.','زائرین کو ویب سائٹ کی زبان بدلنے دیں۔'),
    entry('themeSwitch','appearance','Dark / light button','ڈارک / لائٹ بٹن','Let visitors change the public theme.','زائرین کو پبلک ویب سائٹ کا تھیم بدلنے دیں۔'),
    entry('ownerShortcut','appearance','Owner shortcut in header','ہیڈر میں مالک کا شارٹ کٹ','Show the owner portrait link in the header.','ہیڈر میں مالک کی تصویر والا لنک دکھائیں۔',['pageOwner']),
    entry('announcements','appearance','Moving announcements','چلتے ہوئے اعلانات','Use the same announcement switch as the Announcements editor.','اعلانات کے ایڈیٹر والا ہی سوئچ استعمال کریں۔',[],['announcement','enabled'],false),
    entry('backToTop','appearance','Back-to-top arrow','اوپر جانے والا تیر','Show the arrow for returning to the top.','صفحے کے اوپر جانے والا تیر دکھائیں۔'),
    entry('footer','appearance','Website footer','ویب سائٹ کا فوٹر','Show the information at the bottom of public pages.','پبلک صفحات کے نیچے والا حصہ دکھائیں۔'),
    entry('developer','appearance','Developer button and card','ڈویلپر کا بٹن اور کارڈ','Show the developer button in the footer and allow its card to open.','فوٹر میں ڈویلپر کا بٹن دکھائیں اور کارڈ کھولنے دیں۔',['footer']),
    entry('homeHero','home','Main homepage banner','ہوم پیج کا مرکزی بینر','Show the main headline and introduction banner.','مرکزی سرخی اور تعارف والا بینر دکھائیں۔',['pageHome']),
    entry('homeHeroImage','home','Banner background picture','بینر کی بیک گراؤنڈ تصویر','Show the image behind the homepage banner.','ہوم بینر کے پیچھے والی تصویر دکھائیں۔',['pageHome','homeHero']),
    entry('homeServices','home','Services section','خدمات کا حصہ','Show the business services on the homepage.','ہوم پیج پر کاروبار کی خدمات دکھائیں۔',['pageHome']),
    entry('homeSizes','home','Plot sizes section','پلاٹ سائز کا حصہ','Show the advertised plot sizes.','پلاٹ کے سائز والا حصہ دکھائیں۔',['pageHome']),
    entry('homeInstallments','home','Instalment section','قسطوں کا حصہ','Show the instalment information and contact section.','قسطوں کی معلومات اور متعلقہ رابطے کا حصہ دکھائیں۔',['pageHome']),
    entry('homeAbout','home','About section','تعارف کا حصہ','Show the business introduction on the homepage.','ہوم پیج پر کاروبار کا تعارف دکھائیں۔',['pageHome']),
    entry('homePoster','home','Business poster link','کاروباری پوسٹر کا لنک','Show the business poster link in the About section.','تعارف والے حصے میں کاروباری پوسٹر کا لنک دکھائیں۔',['pageHome','homeAbout']),
    entry('homeProcess','home','Enquiry steps section','رابطے کے مراحل','Show the steps for making a property enquiry.','پراپرٹی کی معلومات لینے کے مراحل دکھائیں۔',['pageHome']),
    entry('homeFaq','home','Questions and answers','سوالات اور جوابات','Show the homepage questions and answers.','ہوم پیج پر سوالات اور جوابات دکھائیں۔',['pageHome']),
    entry('propertySearch','properties','Property search and filters','پراپرٹی کی تلاش اور فلٹر','Let visitors search by price, area, location and status.','قیمت، رقبہ، مقام اور حیثیت سے تلاش کرنے دیں۔',['pageProperties']),
    entry('categoryFilters','properties','Property category buttons','پراپرٹی کی قسم کے بٹن','Show category buttons such as plots, shops and agricultural land.','پلاٹ، دکان اور زرعی زمین جیسے قسم کے بٹن دکھائیں۔',['pageProperties']),
    entry('propertySorting','properties','Property sorting','پراپرٹیز کی ترتیب','Let visitors choose the order of search results.','زائرین کو تلاش کے نتائج کی ترتیب بدلنے دیں۔',['pageProperties','propertySearch']),
    entry('availableProperties','properties','Available properties','دستیاب پراپرٹیز','Show listings marked Available without changing their saved status.','محفوظ حیثیت بدلے بغیر دستیاب پراپرٹیز دکھائیں۔',['pageProperties']),
    entry('soldProperties','properties','Sold properties','فروخت شدہ پراپرٹیز','Show listings marked Sold without deleting them.','فروخت شدہ پراپرٹیز کو حذف کیے بغیر دکھائیں۔',['pageProperties']),
    entry('posterViewer','properties','Poster and photo viewer','پوسٹر اور تصویر کا ویوور','Allow visitors to open property posters and photos.','زائرین کو پراپرٹی کے پوسٹر اور تصاویر کھولنے دیں۔',['pageProperties']),
    entry('propertyEnquiry','properties','Property WhatsApp enquiry','پراپرٹی کے لیے واٹس ایپ رابطہ','Show a WhatsApp button with the selected property details.','منتخب پراپرٹی کی تفصیلات والا واٹس ایپ بٹن دکھائیں۔',['pageProperties','whatsapp']),
    entry('propertyLikes','properties','Property Like button','پراپرٹی کا لائک بٹن','Let visitors like or unlike a property.','زائرین کو پراپرٹی لائک کرنے یا لائک واپس لینے دیں۔',['pageProperties']),
    entry('showLikeCounts','properties','Public Like counts','لائک کی عوامی گنتی','Show property Like totals to visitors. Admin reports remain separate.','زائرین کو پراپرٹی کے لائکس کی گنتی دکھائیں۔ ایڈمن رپورٹس الگ ہیں۔',['pageProperties','propertyLikes']),
    entry('advertisementSearch','advertisements','Advertisement search','اشتہارات کی تلاش','Search published advertising posters by title and tags.','شائع شدہ اشتہارات کو عنوان اور ٹیگز سے تلاش کریں۔',['pageAdvertisements']),
    entry('advertisementViewer','advertisements','Advertisement poster viewer','اشتہاری پوسٹر کا ویوور','Open advertising posters in the larger viewer.','اشتہاری پوسٹر بڑے ویوور میں کھولیں۔',['pageAdvertisements']),
    entry('advertisementContact','advertisements','Advertisement enquiries','اشتہار سے رابطہ','Allow WhatsApp enquiries with the advertisement reference.','اشتہار کے حوالہ نمبر کے ساتھ واٹس ایپ رابطہ فعال کریں۔',['pageAdvertisements','whatsapp']),
    entry('whatsapp','contact','All business WhatsApp links','کاروبار کے تمام واٹس ایپ لنک','Enable business WhatsApp links and enquiry buttons.','کاروبار کے واٹس ایپ لنک اور رابطے کے بٹن فعال کریں۔'),
    entry('floatingWhatsApp','contact','Floating WhatsApp button','فلوٹنگ واٹس ایپ بٹن','Use the same visibility switch as the WhatsApp button editor.','واٹس ایپ بٹن کے ایڈیٹر والا ہی سوئچ استعمال کریں۔',['whatsapp'],['whatsappButton','visible']),
    entry('call','contact','Call buttons','کال کے بٹن','Show business phone-call buttons and links.','کاروبار کو کال کرنے والے بٹن اور لنک دکھائیں۔'),
    entry('mobileCall','contact','Sticky mobile Call button','موبائل کا مستقل کال بٹن','Show the mobile Call button at the bottom of the screen.','موبائل اسکرین کے نیچے مستقل کال بٹن دکھائیں۔',['call']),
    entry('email','contact','Business email link','کاروبار کا ای میل لنک','Show the configured business email link.','درج کیا گیا کاروباری ای میل لنک دکھائیں۔'),
    entry('address','contact','Office address','دفتر کا پتہ','Show the office address on the public website.','پبلک ویب سائٹ پر دفتر کا پتہ دکھائیں۔'),
    entry('copyPhone','contact','Copy phone number','فون نمبر کاپی کریں','Show the button for copying the business phone number.','کاروبار کا فون نمبر کاپی کرنے والا بٹن دکھائیں۔',['call']),
    entry('maps','contact','Map and directions links','نقشے اور راستے کے لنک','Show office map and directions links.','دفتر کے نقشے اور راستے کے لنک دکھائیں۔'),
    entry('socialLinks','contact','Business social media links','کاروبار کے سوشل میڈیا لنک','Show the business social media links.','کاروبار کے سوشل میڈیا لنک دکھائیں۔'),
    entry('feedback','contact','Feedback form','رائے دینے کا فارم','Let visitors send reviews for admin approval.','زائرین کو ایڈمن کی منظوری کے لیے اپنی رائے بھیجنے دیں۔'),
    entry('reviews','contact','Approved customer reviews','منظور شدہ صارف آرا','Show only reviews approved by the admin.','صرف ایڈمن کی منظور کردہ آرا دکھائیں۔'),
    entry('analytics','contact','Visitor reports','وزٹر رپورٹس','Count visits and useful actions for private admin reports.','ایڈمن کی نجی رپورٹ کے لیے وزٹس اور اہم ایکشنز گنیں۔'),
    entry('ownerPortrait','owner','Owner photograph','مالک کی تصویر','Show the owner picture wherever it appears on the public website.','پبلک ویب سائٹ پر مالک کی تصویر دکھائیں۔'),
    entry('ownerBio','owner','Owner introduction','مالک کا تعارف','Show the owner introduction on profile and contact pages.','پروفائل اور رابطے کے صفحات پر مالک کا تعارف دکھائیں۔'),
    entry('profileDetails','owner','Owner profile details','مالک کی پروفائل کی تفصیلات','Show the extra details on the owner profile.','مالک کے پروفائل کی اضافی تفصیلات دکھائیں۔',['pageOwner']),
    entry('profileGallery','owner','Profile albums','پروفائل البمز','Show published profile photographs and posters.','پروفائل کی شائع شدہ تصاویر اور پوسٹر دکھائیں۔',['pageOwner']),
    entry('profileGalleryViewer','owner','Profile photo viewer','پروفائل تصویر کا ویوور','Open published profile images in the larger viewer.','پروفائل کی شائع شدہ تصاویر بڑے ویوور میں کھولیں۔',['pageOwner','profileGallery']),
    entry('familyAlbum','owner','Family album','خاندانی البم','Show published posts in the Family album.','خاندانی البم کی شائع شدہ پوسٹس دکھائیں۔',['pageOwner','profileGallery']),
    entry('achievementsAlbum','owner','Achievements album','کامیابیوں کا البم','Show published achievements and milestones.','شائع شدہ کامیابیاں اور اہم لمحات دکھائیں۔',['pageOwner','profileGallery']),
    entry('otherHighlights','owner','Other profile highlights','پروفائل کی دیگر جھلکیاں','Show other published profile highlights.','پروفائل کی دیگر شائع شدہ جھلکیاں دکھائیں۔',['pageOwner','profileGallery']),
    entry('officePhotos','office','Office photographs','دفتر کی تصاویر','Show office photographs on the office page.','دفتر کے صفحے پر دفتر کی تصاویر دکھائیں۔',['pageOffice']),
    entry('officeHours','office','Office opening hours','دفتر کے اوقات','Show the saved office hours on contact and office pages.','رابطے اور دفتر کے صفحات پر محفوظ دفتری اوقات دکھائیں۔'),
    entry('officeClock','office','Pakistan clock','پاکستان کی گھڑی','Use the office schedule clock switch.','دفتری اوقات میں گھڑی والا سوئچ استعمال کریں۔',['pageOffice','officeHours'],['office','schedule','showClock']),
    entry('memorial','memorial','Memorial and prayer window','یادِ رفتگاں اور دعا کی ونڈو','Show memorial links and allow the memorial window to open.','یادِ رفتگاں کے لنک دکھائیں اور ونڈو کھولنے دیں۔'),
    entry('memorialPhoto','memorial','Memorial photograph','یادِ رفتگاں کی تصویر','Show the photograph inside the memorial window.','یادِ رفتگاں کی ونڈو میں تصویر دکھائیں۔',['memorial']),
    entry('memorialQuotes','memorial','Verses, prayer and Hadith','آیات، دعا اور حدیث','Show verses, prayer and Hadith in the memorial window.','یادِ رفتگاں کی ونڈو میں آیات، دعا اور حدیث دکھائیں۔',['memorial']),
    entry('memorialAudio','memorial','Recitation audio','تلاوت کی آواز','Allow recitation playback in the memorial window.','یادِ رفتگاں کی ونڈو میں تلاوت چلانے دیں۔',['memorial']),
    entry('personalCounters','memorial','Personal prayer counters','ذاتی دعا کے کاؤنٹر','Allow personal counters without deleting previously saved counts.','پہلے سے محفوظ گنتی حذف کیے بغیر ذاتی کاؤنٹر استعمال کرنے دیں۔',['memorial']),
    entry('liveCounters','memorial','Shared live counters','مجموعی لائیو کاؤنٹر','Allow shared counters and their live connection.','مجموعی کاؤنٹر اور ان کا لائیو رابطہ فعال کریں۔',['memorial'])
  ]);
  const definitions = new Map(catalog.map(item=>[item.key,item]));
  const pages = Object.freeze([
    {key:'pageHome', id:'home', file:'index.html'},
    {key:'pageProperties', id:'gallery', file:'gallery.html'},
    {key:'pageAdvertisements', id:'advertisements', file:'advertisements.html'},
    {key:'pageOwner', id:'owner', file:'owner.html'},
    {key:'pageContact', id:'contact', file:'contact.html'},
    {key:'pageOffice', id:'office', file:'office.html'}
  ].map(Object.freeze));
  const own = (object,key) => Object.prototype.hasOwnProperty.call(object,key);
  const forbidden = new Set(['__proto__','constructor','prototype']);
  const object = value => value!==null && typeof value==='object' && Object.prototype.toString.call(value)==='[object Object]';
  function getPath(content,path) { return path.reduce((value,key)=>value?.[key],content); }
  function flagMap(content) {
    const flags=content?.featureControls;
    if(flags===undefined) return;
    if(!object(flags)||Object.keys(flags).length>128) throw Error('Invalid Website controls settings. / ویب سائٹ کے سوئچ درست نہیں۔');
    for(const [key,value] of Object.entries(flags)) {
      if(forbidden.has(key)||!/^[a-z][A-Za-z0-9]{0,63}$/.test(key)||typeof value!=='boolean') throw Error('Website control must be On or Off: '+key+' / سوئچ صرف آن یا آف ہو سکتا ہے۔');
    }
    return flags;
  }
  function validate(content) {
    if(!object(content)) throw Error('Website content must be an object.');
    flagMap(content);
    for(const item of catalog) if(item.aliasPath) {
      const value=getPath(content,item.aliasPath);
      if(value!==undefined&&typeof value!=='boolean') throw Error('Website control must be On or Off: '+item.key);
    }
    return content;
  }
  function setPath(content,path,value) {
    let current=content;
    for(const key of path.slice(0,-1)) {
      if(current[key]===undefined) current[key]={};
      if(!object(current[key])) throw Error('Invalid Website controls parent: '+key);
      current=current[key];
    }
    current[path[path.length-1]]=value;
  }
  function normalize(content) {
    validate(content);
    if(content.featureControls===undefined) content.featureControls={};
    for(const item of catalog) {
      if(item.aliasPath) {
        if(getPath(content,item.aliasPath)===undefined) setPath(content,item.aliasPath,item.defaultValue);
        // The established editor field is the only source of truth for these switches.
        delete content.featureControls[item.key];
      } else if(!own(content.featureControls,item.key)) content.featureControls[item.key]=item.defaultValue;
    }
    return content;
  }
  function raw(content,key) {
    const item=definitions.get(key);if(!item) return false;
    const value=item.aliasPath?getPath(content,item.aliasPath):content?.featureControls?.[key];
    return value===undefined?item.defaultValue:value===true;
  }
  function enabled(content,key) {
    const item=definitions.get(key);
    return Boolean(item&&raw(content,key)&&item.parents.every(parent=>enabled(content,parent)));
  }
  function set(content,key,value) {
    const item=definitions.get(key);
    if(!item) throw Error('Unknown Website control: '+key);
    if(typeof value!=='boolean') throw Error('Website control must be On or Off: '+key);
    validate(content);
    if(item.aliasPath) {
      setPath(content,item.aliasPath,value);
      if(content.featureControls) delete content.featureControls[key];
    } else {
      if(content.featureControls===undefined) content.featureControls={};
      content.featureControls[key]=value;
    }
    return content;
  }
  function pageKey(page) {
    if(typeof page!=='string') return null;
    if(definitions.has(page)&&pages.some(item=>item.key===page)) return page;
    if(/(?:^|\/)(?:admin|ajtech-card)(?:\/|$)/i.test(page.split(/[?#]/,1)[0])) return null;
    let name=page.trim().split(/[?#]/,1)[0].replace(/\/+$/,'').split('/').pop().toLowerCase();
    if(!name && page.trim().startsWith('/')) name='index';
    if(name==='properties') name='gallery';
    return pages.find(item=>name===item.id||name===item.file||name===item.file.replace(/\.html$/,''))?.key||null;
  }
  function pageEnabled(content,page) { const key=pageKey(page);return key?enabled(content,key):false; }
  function baseDirectory(base) {
    const path=decodeURIComponent(base.pathname);
    const known=/(?:^|\/)(?:index|gallery|advertisements|owner|contact|office)(?:\.html)?\/?$/i;
    if(known.test(path)) return path.replace(known,'/').replace(/\/+/g,'/');
    return path.endsWith('/')?path:path.slice(0,path.lastIndexOf('/')+1);
  }
  function canNavigate(content,url,baseURI) {
    if(typeof url!=='string'||!url.trim()) return false;
    try {
      const fallback=scope.document?.baseURI||'https://jsa.invalid/';
      const base=new URL(baseURI||fallback),destination=new URL(url,base);
      if(['mailto:','tel:'].includes(destination.protocol)) return true;
      if(!['http:','https:'].includes(destination.protocol)) return false;
      if(destination.origin!==base.origin) return true;
      const directory=baseDirectory(base),pathname=decodeURIComponent(destination.pathname);
      for(const page of pages) {
        const stem=page.file.replace(/\.html$/,'');
        const routes=[directory+page.file,directory+stem,directory+stem+'/'];
        if(page.id==='home') routes.push(directory);
        if(routes.includes(pathname)) return enabled(content,page.key);
      }
      // Admin, password recovery and other applications are never disabled here.
      return true;
    } catch(error) { return false; }
  }
  function firstEnabledPage(content) { return pages.find(page=>enabled(content,page.key))?.file||null; }
  const api=Object.freeze({catalog,groups,raw,enabled,set,normalize,validate,pageKey,pageEnabled,canNavigate,firstEnabledPage});
  scope.JSA_FEATURES=api;
  if(typeof module==='object'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
