/* Apply published visibility preferences without removing editor data or DOM hooks. */
(() => {
  'use strict';
  const features=window.JSA_FEATURES;
  if(!features) return;
  let current=null;
  const text=(en,ur)=>document.documentElement.lang==='ur'?ur:en;
  const tokens=value=>(value||'').trim().split(/\s+/).filter(Boolean);
  function ownEnabled(element,content) {
    const all=tokens(element.getAttribute('data-feature'));
    const any=tokens(element.getAttribute('data-feature-any'));
    return all.every(key=>features.enabled(content,key)) && (!any.length || any.some(key=>features.enabled(content,key)));
  }
  function elementEnabled(element,content=current) {
    if(!element||!content) return true;
    if(element.closest('#main')&&!features.pageEnabled(content,document.body.dataset.page)) return false;
    for(let node=element;node&&node.nodeType===1;node=node.parentElement) if(!ownEnabled(node,content)) return false;
    return true;
  }
  function closeDialog(id) {
    const dialog=document.getElementById(id);
    if(dialog?.open) dialog.close();
  }
  function routeEnabled(link,content) {
    const href=link.getAttribute('href');
    if(href==='#page-unavailable'&&!document.getElementById('page-unavailable')?.hidden) return true;
    return features.canNavigate(content,href,document.baseURI);
  }
  function unavailable(content,blocked) {
    const panel=document.getElementById('page-unavailable');
    if(!panel) return;
    panel.hidden=!blocked;
    if(!blocked) return;
    const paused=!features.enabled(content,'siteEnabled');
    document.getElementById('unavailable-title').textContent=paused
      ?text('We will be back soon','ہم جلد واپس آئیں گے')
      :text('This page is currently unavailable','یہ صفحہ فی الحال دستیاب نہیں');
    document.getElementById('unavailable-message').textContent=paused
      ?text('The website is temporarily paused. Please visit again later.','ویب سائٹ عارضی طور پر بند ہے۔ براہِ کرم کچھ دیر بعد دوبارہ دیکھیں۔')
      :text('You can use the available pages and contact options below.','نیچے موجود دستیاب صفحات اور رابطے کے طریقے استعمال کر سکتے ہیں۔');
    const links=document.getElementById('unavailable-links');links.replaceChildren();
    for(const [id,url,en,ur] of [['home','index.html','Home','ہوم'],['gallery','gallery.html','Properties','پراپرٹیز'],['advertisements','advertisements.html','Advertisements','اشتہارات'],['owner','owner.html','Owner profile','مالک کا تعارف'],['contact','contact.html','Contact','رابطہ'],['office','office.html','Our office','ہمارا دفتر']]) {
      if(!features.pageEnabled(content,id)) continue;
      const a=document.createElement('a');a.href=url;a.className='button';a.textContent=text(en,ur);links.append(a);
    }
    for(const [key,url,en,ur] of [['whatsapp',content.whatsapp,'WhatsApp','واٹس ایپ'],['call',content.call,'Call us','کال کریں']]) {
      if(!features.enabled(content,key)||!url) continue;
      const a=document.createElement('a');a.href=url;a.className='button gold';a.textContent=text(en,ur);
      if(key==='whatsapp'){a.target='_blank';a.rel='noopener noreferrer';}
      links.append(a);
    }
    if(!links.children.length&&!paused) document.getElementById('unavailable-message').textContent=text('Please check again later.','براہِ کرم کچھ دیر بعد دوبارہ دیکھیں۔');
  }
  function apply(content) {
    current=content;
    const root=document.documentElement;
    const blocked=!features.pageEnabled(content,document.body.dataset.page);
    const focused=document.activeElement;
    document.querySelectorAll('[data-feature],[data-feature-any]').forEach(element=>{
      const off=!ownEnabled(element,content);
      element.toggleAttribute('data-feature-off',off);
      element.inert=off;
    });
    const main=document.getElementById('main');
    if(main){main.toggleAttribute('data-feature-off',blocked);main.inert=blocked;}
    unavailable(content,blocked);
    document.querySelector('.skip')?.setAttribute('href',blocked?'#page-unavailable':'#main');

    const firstPage=features.firstEnabledPage(content);
    document.querySelectorAll('a.brand').forEach(brand=>{
      if(firstPage) brand.setAttribute('href',firstPage);else brand.removeAttribute('href');
    });
    document.querySelectorAll('a[href]').forEach(link=>{
      const off=!routeEnabled(link,content);
      link.toggleAttribute('data-route-off',off);
      link.inert=off||!elementEnabled(link,content);
    });
    root.dataset.mobileCall=features.enabled(content,'mobileCall')?'on':'off';
    root.dataset.ownerPortrait=features.enabled(content,'ownerPortrait')?'on':'off';
    root.dataset.heroImage=features.enabled(content,'homeHeroImage')?'on':'off';

    if(!features.enabled(content,'navigation')){
      root.dataset.menuOpen='false';
      document.getElementById('menu-toggle')?.setAttribute('aria-expanded','false');
    }
    if(blocked||!features.enabled(content,'posterViewer')) closeDialog('lightbox');
    if(blocked||(document.body.dataset.page==='owner'&&!features.enabled(content,'profileGalleryViewer'))||(document.body.dataset.page==='advertisements'&&!features.enabled(content,'advertisementViewer'))) closeDialog('poster-collection-viewer');
    if(!features.enabled(content,'ownerShortcut')) closeDialog('owner-dialog');
    if(!features.enabled(content,'developer')){
      closeDialog('ajtech-dialog');
      document.getElementById('ajtech-card')?.removeAttribute('src');
    }
    if(!features.enabled(content,'memorial')) closeDialog('memorial-dialog');
    if(!features.enabled(content,'memorialAudio')){
      const audio=document.getElementById('memorial-audio');
      if(audio){audio.pause();if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load();}}
    }
    // Avoid requesting images hidden by a published switch. Existing renderers
    // restore their sources from confirmed content when the switch is turned on.
    document.querySelectorAll('img').forEach(image=>{
      if(image.dataset.image==='logo') return;
      if(!elementEnabled(image,content)) image.removeAttribute('src');
    });
    if(focused&&focused!==document.body&&(!elementEnabled(focused,content)||focused.hasAttribute('data-route-off'))){
      const target=blocked?document.getElementById('page-unavailable'):main;
      if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    }
    window.JSA_PUBLIC_NAVIGATION?.refresh();
  }
  // Guard existing or stale controls as well as their visual presentation.
  document.addEventListener('click',event=>{
    if(!current) return;
    const control=event.target.closest?.('a,button');
    if(!control) return;
    const blocked=!elementEnabled(control,current)||(control.matches('a[href]')&&!routeEnabled(control,current));
    if(blocked){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  window.JSA_PUBLIC_CONTROLS={apply,elementEnabled};
})();
