/* Presentation and navigation only. Publishing and authentication stay in admin.js. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const sidebar = $('#admin-sidebar');
  const search = $('#menu-search');
  const clearSearch = $('#menu-search-clear');
  const nav = $('#sections');
  const backdrop = $('.menu-backdrop');
  const display = $('#display-settings');
  const mobile = window.matchMedia('(max-width:850px)');
  let language = 'en', authenticated = false, drawerOpen = false, returnFocus = null, measureFrame = 0, layerHandler = null, reportedDisplay = false;
  const openGroups = new Set(['manage']);
  const paths = {
    menu: ['M4 6h16M4 12h16M4 18h16'],
    search: ['M21 21l-5-5', 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
    close: ['M6 6l12 12M6 18L18 6'],
    back: ['M19 12H5M12 5l-7 7 7 7'],
    overview: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
    controls: ['M7 5h10a7 7 0 0 1 0 14H7A7 7 0 0 1 7 5', 'M10 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
    home: ['M3 11l9-8 9 8M5 10v11h14V10M9 21v-7h6v7'],
    properties: ['M4 21V5h10v16M14 10h6v11M2 21h20M8 8h2M8 12h2M8 16h2M17 14h1M17 18h1'],
    media: ['M3 3h18v18H3zM3 16l5-5 5 5 3-3 5 5M8 7h.01'],
    advertisements: ['M3 8v8h4l12 4V4L7 8H3M7 16l2 5h4l-2-4M22 8v8'],
    'profile-gallery': ['M3 7h14v14H3zM7 3h14v14M3 17l4-4 4 4 2-2 4 4M7 11h.01'],
    feedback: ['M21 11a9 9 0 0 1-9 9H5l-3 2 1-6A9 9 0 1 1 21 11M8 10h8M8 14h5'],
    analytics: ['M4 3v18h17M8 17v-5M13 17V8M18 17V5'],
    brand: ['M20 21v-2a7 7 0 0 0-14 0v2', 'M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
    services: ['M3 8h18v13H3zM8 8V4h8v4M3 13h18M10 13v3h4v-3'],
    contact: ['M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2C9 21 3 15 3 5a2 2 0 0 1 2-2'],
    office: ['M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0', 'M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
    chat: ['M21 11a9 9 0 0 1-9 9H5l-3 2 1-6A9 9 0 1 1 21 11M8 10h8M8 14h5'],
    social: ['M8 12l8-6M8 12l8 6', 'M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
    developer: ['M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18'],
    memorial: ['M12 21C1 14 0 7 5 4c3-2 6 0 7 2 1-2 4-4 7-2 5 3 4 10-7 17'],
    categories: ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14l4.5 7h-9z'],
    navigation: ['M7 6h14M7 12h14M7 18h14M3 6h.01M3 12h.01M3 18h.01'],
    appearance: ['M4 7h16M4 17h16M8 4v6M16 14v6'],
    announcement: ['M3 10v5h4l12 5V5L7 10H3M7 15l2 6h4l-3-5M22 9v7'],
    seo: ['M14 3h7v7M21 3l-9 9M10 5H3v16h16v-7'],
    labels: ['M4 4h16M12 4v16M8 20h8'],
    backup: ['M12 3v12M7 10l5 5 5-5M4 16v5h16v-5'],
    reload: ['M20 7A9 9 0 1 0 21 14M20 3v5h-5'],
    publish: ['M12 16V3M7 8l5-5 5 5M4 15v6h16v-6'],
    moon: ['M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10'],
    sun: ['M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1', 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0'],
    language: ['M3 5h12M9 3v2M5 5c0 6 6 9 9 10M13 5c0 6-6 9-10 10M14 21l4-11 4 11M15 18h6']
  };
  const groups = [
    { id:'manage', en:'Daily workspace', ur:'روزمرہ کام', icon:'overview', items:['overview','controls','properties','advertisements','media','feedback','analytics','inquiries'] },
    { id:'business', en:'Business & pages', ur:'کاروبار اور صفحات', icon:'home', items:['brand','profile-gallery','home','services','contact','office'] },
    { id:'connect', en:'Connect & share', ur:'رابطے اور مواد', icon:'social', items:['whatsapp-button','social','announcement','memorial','developer'] },
    { id:'settings', en:'Website settings', ur:'ویب سائٹ سیٹنگز', icon:'appearance', items:['categories','navigation','appearance','labels','seo','backup'] }
  ];
  const aliases = {
    overview:'dashboard summary home jaiza', controls:'website controls toggle switch features pages enable disable show hide on off band khol settings کنٹرول بند چالو صفحات فیچرز دکھائیں چھپائیں', properties:'property plot plots house land gallery poster price qeemat raqba location پراپرٹی پلاٹ مکان زمین پوسٹر قیمت رقبہ',
    advertisements:'advertising ads marketing poster promotion اشتہار اشتہارات پوسٹر', 'profile-gallery':'profile albums family achievements highlights photos خاندان کامیابیاں تصاویر البم', feedback:'reviews rating feedback pending approve reject رائے جائزہ منظوری', analytics:'reports visits visitors views clicks likes performance رپورٹ کارکردگی زائرین',
    media:'images photos picture tasveer upload تصاویر تصویر', brand:'logo owner profile malik rana irfan لوگو مالک پروفائل رانا عرفان',
    home:'homepage banner hero image front ہوم بینر', services:'about khidmat تعارف خدمات', contact:'phone call whatsapp address email rabta فون واٹس ایپ پتہ رابطہ',
    office:'location map timings schedule daftar hours لوکیشن اوقات دفتر نقشہ', 'whatsapp-button':'whatsapp floating chat button wa واٹس ایپ بٹن',
    social:'facebook instagram youtube tiktok links سوشل میڈیا', announcement:'ticker moving heading news elan اعلان چلتی سرخی',
    memorial:'prayer dua quran tilawat khursheed دعا تلاوت خورشید', developer:'asad ajtech developer card اسد ڈویلپر',
    categories:'types qism اقسام', navigation:'menu links order مینو لنک', appearance:'theme color colour font dark light design تھیم رنگ فونٹ',
    labels:'words text translation urdu english ترجمہ الفاظ متن', seo:'sharing share preview poster google search title description شیئر پریویو پوسٹر سرچ',
    inquiries:'customer enquiry notes lead customer gahak رابطہ گاہک انکوائری نوٹس', backup:'export import restore json reset بیک اپ بحال'
  };
  const copy = {
    en:{ display:'DISPLAY & ACCOUNT', font:'Font', size:'Size', viewWebsite:'View website ↗', workspace:'WORKSPACE', menuHeading:'Your control centre', searchMenu:'Search menu', mainAdmin:'Main admin workspace', administration:'JOYIA / ADMINISTRATION', placeholder:'Find a section…', empty:'No matching sections. Try a different word.', menu:'Menu', close:'Close menu', clear:'Clear search', logout:'Sign out', reload:'Reload', backup:'Backup', publish:'Publish changes', themeDark:'Dark mode', themeLight:'Light mode', skip:'Skip to editor' },
    ur:{ display:'ڈسپلے اور اکاؤنٹ', font:'فونٹ', size:'سائز', viewWebsite:'ویب سائٹ دیکھیں ↗', workspace:'ورک اسپیس', menuHeading:'آپ کا کنٹرول سینٹر', searchMenu:'مینو میں تلاش', mainAdmin:'مین ایڈمن ورک اسپیس', administration:'جوئیہ / انتظامیہ', placeholder:'مطلوبہ سیکشن تلاش کریں…', empty:'کوئی سیکشن نہیں ملا۔ دوسرا لفظ لکھیں۔', menu:'مینو', close:'مینو بند کریں', clear:'تلاش صاف کریں', logout:'سائن آؤٹ', reload:'دوبارہ لوڈ', backup:'بیک اَپ', publish:'شائع کریں', themeDark:'ڈارک موڈ', themeLight:'لائٹ موڈ', skip:'ایڈیٹر پر جائیں' }
  };
  Object.assign(copy.en,{back:'Back',overview:'Overview',backWebsite:'← Back to website',checkingSession:'Checking your admin session…',loadingWorkspace:'Loading your workspace…',loadingHelp:'Your saved website content is being checked. Please wait.',retryLoading:'Retry',slowLoading:'Taking longer than usual. Check your connection, then retry.'});
  Object.assign(copy.ur,{back:'واپس',overview:'جائزہ',backWebsite:'ویب سائٹ پر واپس جائیں',checkingSession:'ایڈمن سیشن چیک ہو رہا ہے…',loadingWorkspace:'آپ کا ورک اسپیس لوڈ ہو رہا ہے…',loadingHelp:'ویب سائٹ کا محفوظ مواد چیک ہو رہا ہے۔ براہِ کرم انتظار کریں۔',retryLoading:'دوبارہ کوشش کریں',slowLoading:'معمول سے زیادہ وقت لگ رہا ہے۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔'});
  function icon(name, className='ui-icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:className})) svg.setAttribute(key,value);
    for(const d of paths[name] || paths.navigation){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}
    return svg;
  }
  function textSpan(text, className='control-label') { const span=document.createElement('span');span.className=className;span.textContent=text;return span; }
  function labelControl(element, name, text) { element.replaceChildren(icon(name),textSpan(text));element.setAttribute('aria-label',text);element.title=text; }
  function normalize(value) { return String(value).normalize('NFKC').toLocaleLowerCase().replace(/[\u064B-\u065F\u0670]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').trim(); }
  function measure() {
    measureFrame=0;
    for(const [variable,selector] of [['--admin-top-height','.top'],['--admin-publish-height','.publish-bar']]) {
      const element=$(selector),height=Math.ceil(element.getBoundingClientRect().height);
      if(height && root.style.getPropertyValue(variable)!==height+'px') root.style.setProperty(variable,height+'px');
    }
  }
  function queueMeasure() { if(!measureFrame) measureFrame=requestAnimationFrame(measure); }
  function updateDrawer() {
    const modal=mobile.matches && drawerOpen && authenticated;
    document.body.classList.toggle('menu-open',modal);
    backdrop.hidden=!modal;
    sidebar.inert=mobile.matches && !modal;
    sidebar.setAttribute('aria-hidden',String(mobile.matches && !modal));
    $('#admin-menu-toggle').setAttribute('aria-expanded',String(modal));
    $('.top').inert=modal;
    $('.studio').inert=modal;
    $('.skip-link').inert=modal;
    if(modal){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');}
    else {sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');}
  }
  function closeMenu(restoreFocus=true,silent=false) {
    const wasOpen=drawerOpen;
    drawerOpen=false;updateDrawer();
    if(wasOpen && restoreFocus && returnFocus && returnFocus.isConnected && !returnFocus.hidden) returnFocus.focus({preventScroll:true});
    if(wasOpen && !silent)layerHandler?.(null);
  }
  function openMenu(focusSearch=true, trigger=$('#admin-menu-toggle'),silent=false) {
    if(!authenticated) return;
    reportedDisplay=false;display.open=false;
    returnFocus=trigger;
    if(mobile.matches){const changed=!drawerOpen;drawerOpen=true;updateDrawer();if(changed&&!silent)layerHandler?.('menu');}
    if(focusSearch){search.focus({preventScroll:true});search.select();}
    else $('#admin-menu-close').focus({preventScroll:true});
  }
  function filterMenu() {
    const words=normalize(search.value).split(/\s+/).filter(Boolean);
    let count=0;
    for(const group of nav.querySelectorAll('.menu-group')){
      let visible=0;
      for(const button of group.querySelectorAll('[data-section]')){
        const match=words.every(word=>button.dataset.search.includes(word));
        button.hidden=!match;
        if(match){visible++;count++;}
      }
      group.hidden=visible===0;
      group.open=words.length ? visible>0 : openGroups.has(group.dataset.group);
      group.querySelector('.group-count').textContent=String(visible);
    }
    clearSearch.hidden=!search.value;
    $('#menu-empty').hidden=count!==0;
    $('#menu-result-count').textContent=language==='ur' ? `${count} سیکشن${words.length?' ملے':''}` : `${count} ${words.length?'matching sections':'sections'}`;
  }
  function updateTheme(mode, lang=language) {
    const words=copy[lang];
    labelControl($('#admin-theme'),mode==='dark'?'sun':'moon',mode==='dark'?words.themeLight:words.themeDark);
    $('#admin-theme').setAttribute('aria-pressed',String(mode==='dark'));
    queueMeasure();
  }
  function syncLanguage(lang) {
    language=lang==='ur'?'ur':'en';
    const words=copy[language];
    document.querySelectorAll('[data-shell-text]').forEach(element=>{element.textContent=words[element.dataset.shellText]||'';});
    labelControl($('#admin-menu-toggle'),'menu',words.menu);
    labelControl($('#admin-menu-search'),'search',words.searchMenu);
    labelControl($('#admin-menu-close'),'close',words.close);
    labelControl(clearSearch,'close',words.clear);
    labelControl(display.querySelector('summary'),'appearance',words.display);
    labelControl($('#admin-language'),'language',language==='en'?'اردو':'English');
    labelControl($('#reload'),'reload',words.reload);
    labelControl($('#export'),'backup',words.backup);
    labelControl($('#publish'),'publish',words.publish);
    if($('#admin-back'))labelControl($('#admin-back'),'back',words.back);
    if($('#admin-overview'))labelControl($('#admin-overview'),'overview',words.overview);
    $('#logout').textContent=words.logout;
    $('.skip-link').textContent=words.skip;
    search.placeholder=words.placeholder;
    $('#menu-empty').textContent=words.empty;
    sidebar.setAttribute('aria-label',words.menu);
    nav.setAttribute('aria-label',words.menu);
    updateTheme(root.dataset.adminTheme||'light');
    filterMenu();
  }
  function renderNav(sections, lang, active, onSelect) {
    language=lang;
    const oldScroll=nav.scrollTop;
    const sectionMap=new Map(sections.map(section=>[section[0],section]));
    nav.replaceChildren();
    for(const group of groups){
      if(group.items.includes(active)) openGroups.add(group.id);
      const details=document.createElement('details');details.className='menu-group';details.dataset.group=group.id;
      details.open=openGroups.has(group.id);
      const summary=document.createElement('summary');
      const groupCount=textSpan(String(group.items.length),'group-count');groupCount.setAttribute('aria-hidden','true');
      summary.append(icon(group.icon),textSpan(group[language],'group-label'),groupCount);
      const list=document.createElement('div');list.className='menu-group-items';
      for(const id of group.items){
        const section=sectionMap.get(id);if(!section) continue;
        const button=document.createElement('button');button.type='button';button.className='nav-item'+(active===id?' active':'');
        button.dataset.section=id;button.dataset.search=normalize(section.join(' ')+' '+(aliases[id]||''));
        button.title=section[lang==='en'?1:2];
        if(active===id) button.setAttribute('aria-current','page');
        button.append(icon(id==='whatsapp-button'||id==='inquiries'?'chat':id,'nav-icon'),textSpan(section[lang==='en'?1:2],'nav-label'));
        button.addEventListener('click',()=>onSelect(id));list.append(button);
      }
      details.append(summary,list);
      details.addEventListener('toggle',()=>{if(details.isConnected && !search.value.trim()){if(details.open)openGroups.add(group.id);else openGroups.delete(group.id);}});
      nav.append(details);
    }
    syncLanguage(lang);
    nav.scrollTop=oldScroll;
  }
  function afterRender() {
    for(const input of document.querySelectorAll('#editor .sticky-search input.search')){
      if(input.parentElement.classList.contains('editor-search-field')) continue;
      const wrapper=document.createElement('div');wrapper.className='editor-search-field';
      input.before(wrapper);wrapper.append(icon('search'),input);
      input.type='search';input.setAttribute('aria-label',input.placeholder||'Search');
    }
    queueMeasure();
  }
  function afterNavigate() {
    closeMenu(false,true);reportedDisplay=false;display.open=false;
    window.scrollTo({top:0,behavior:'auto'});
    $('#section-title').focus({preventScroll:true});
    queueMeasure();
  }
  function setAuthenticated(value) {
    authenticated=Boolean(value);
    $('#admin-menu-toggle').hidden=!authenticated;
    $('#admin-menu-search').hidden=!authenticated;
    $('.skip-link').hidden=!authenticated;
    if(!authenticated) closeMenu(false,true);
    updateDrawer();queueMeasure();
  }

  $('.menu-search-icon').append(icon('search'));
  search.addEventListener('input',filterMenu);
  clearSearch.addEventListener('click',()=>{search.value='';filterMenu();search.focus();});
  search.addEventListener('keydown',event=>{
    if(event.key==='Escape' && search.value){event.preventDefault();event.stopPropagation();search.value='';filterMenu();}
    else if(event.key==='Enter' && search.value.trim()){
      const first=nav.querySelector('button[data-section]:not([hidden])');
      if(first){event.preventDefault();first.click();}
    }
  });
  $('#admin-menu-toggle').addEventListener('click',()=>{if(drawerOpen)closeMenu();else openMenu(true,$('#admin-menu-toggle'));});
  $('#admin-menu-search').addEventListener('click',()=>openMenu(true,$('#admin-menu-search')));
  $('#admin-menu-close').addEventListener('click',()=>closeMenu());
  backdrop.addEventListener('click',()=>closeMenu());
  display.addEventListener('toggle',()=>{if(reportedDisplay!==display.open){reportedDisplay=display.open;if(display.open)closeMenu(false,true);layerHandler?.(display.open?'display':null);}queueMeasure();});
  document.addEventListener('click',event=>{if(display.open && !display.contains(event.target))display.open=false;});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      if(drawerOpen){event.preventDefault();closeMenu();}
      else if(display.open){display.open=false;display.querySelector('summary').focus();}
    }
    if(event.key==='Tab' && mobile.matches && drawerOpen){
      const elements=[...sidebar.querySelectorAll('button,input,summary,a[href]')].filter(element=>!element.disabled && !element.hidden && element.getClientRects().length);
      const first=elements[0],last=elements[elements.length-1];
      if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
    }
  });
  mobile.addEventListener('change',()=>{closeMenu(false);queueMeasure();});
  window.addEventListener('resize',queueMeasure,{passive:true});
  if(window.ResizeObserver){const observer=new ResizeObserver(queueMeasure);observer.observe($('.top'));observer.observe($('.publish-bar'));}
  function setLayer(layer){if(layer==='menu'&&mobile.matches)openMenu(true,$('#admin-menu-toggle'),true);else closeMenu(false,true);reportedDisplay=layer==='display';display.open=reportedDisplay;queueMeasure();}
  window.JSA_ADMIN_UI={renderNav,afterRender,afterNavigate,setAuthenticated,syncLanguage,updateTheme,setLayer,getLayer:()=>drawerOpen?'menu':display.open?'display':'',onLayerChange:handler=>{layerHandler=handler;}};
  syncLanguage('en');setAuthenticated(false);queueMeasure();
})();
