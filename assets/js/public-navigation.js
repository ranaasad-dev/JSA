/* Same-tab public navigation. Page history, UI layers and external links stay separate. */
(() => {
  'use strict';
  if (!document.body || !['home','gallery','advertisements','owner','contact','office'].includes(document.body.dataset.page)) return;
  const script = document.querySelector('script[src*="assets/js/public-navigation.js"]');
  const base = script ? new URL('../../', new URL(script.getAttribute('src'), document.baseURI)) : new URL('./', document.baseURI);
  const storageKey = 'jsa-public-navigation-v1:' + base.pathname;
  const stateKey = 'jsaPublicNavigation';
  const pages = ['index.html','gallery.html','advertisements.html','owner.html','contact.html','office.html'];
  const contexts = new Map(), watched = new WeakSet();
  let content = null, journal, snapshot, syncing = false, traversal = false, afterTraversal = null, suspended=false, suspendedDialogs=[], suspendedScroll=null;
  const id = () => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  const t = (en,ur) => document.documentElement.lang === 'ur' ? ur : en;
  function siteUrl(value) {
    try {
      const url = new URL(value, document.baseURI);
      if (url.origin !== base.origin) return null;
      const rootPath=base.pathname.replace(/\/$/,'');
      if(!url.pathname.startsWith(base.pathname)&&url.pathname!==rootPath)return null;
      const name=url.pathname===rootPath?'':url.pathname.slice(base.pathname.length).replace(/\/$/,'');
      if (!(name === '' || pages.includes(name) || pages.some(file=>file.replace(/\.html$/,'')===name))) return null;
      return url;
    } catch (_) { return null; }
  }
  function routeFile(url){const name=url.pathname.slice(base.pathname.length).replace(/\/$/,'');return !name||name==='index'?'index.html':name.endsWith('.html')?name:name+'.html';}
  function sameUrl(a,b,hash=true){const left=siteUrl(a),right=siteUrl(b);return Boolean(left&&right&&routeFile(left)===routeFile(right)&&left.search===right.search&&(!hash||left.hash===right.hash));}
  function loadJournal() {
    try { const parsed = JSON.parse(sessionStorage.getItem(storageKey)); if (parsed && typeof parsed.session === 'string' && parsed.records && typeof parsed.records === 'object') return parsed; } catch (_) {}
    return { session:id(), records:{}, pending:null };
  }
  function saveJournal() {
    const entries = Object.entries(journal.records);
    if (entries.length > 120) for (const [key] of entries.slice(0, entries.length - 120)) delete journal.records[key];
    try { sessionStorage.setItem(storageKey, JSON.stringify(journal)); } catch (_) {}
  }
  function currentRecord(state = history.state) {
    const marker = state?.[stateKey], record = marker?.session === journal.session && journal.records[marker.id];
    return record && siteUrl(record.url) ? record : null;
  }
  function recordState(state,url,{parent=null,context=null,recordId=null}={}) {
    const record = { id:recordId || id(), url:String(url), parent, context };
    journal.records[record.id] = record; saveJournal();
    return { ...(state || {}), [stateKey]:{session:journal.session,id:record.id} };
  }
  function remember() { snapshot = {url:location.href,state:history.state,record:currentRecord()}; }
  function allowed(url) {
    const parsed = siteUrl(url);
    return Boolean(parsed && (!content || window.JSA_FEATURES?.canNavigate(content,parsed.href,base.href)));
  }
  function enabled() { return Boolean(content && window.JSA_FEATURES?.enabled(content,'siteEnabled') && window.JSA_FEATURES?.enabled(content,'navigation')); }
  function predecessor() {
    const record = currentRecord(), previous = record?.parent && journal.records[record.parent];
    return previous && allowed(previous.url) ? previous : null;
  }
  function fallback() {
    const here = new URL(location.href);
    if(routeFile(here)==='index.html'&&allowed(here.href))return null;
    for (const file of pages) {
      const url = new URL(file,base);
      if(file===routeFile(here))continue;
      if (allowed(url.href)) return url.href;
    }
    return null;
  }
  function writeState(state,url,{mode='replace',context}={}) {
    const target = siteUrl(url); if (!target) return false;
    const current = currentRecord();
    if(context===undefined)context=mode==='replace'?current?.context||null:null;
    // Applying search edits belongs to the already-open search layer. Its close
    // transfers the resulting URL to the list entry instead of undoing filters.
    if (current?.context === 'search' && context === null) { mode='replace'; context='search'; }
    const next = recordState(state,target.href,{parent:mode==='push'?current?.id || null:current?.parent || null,context,recordId:mode==='replace'?current?.id:null});
    history[mode==='push'?'pushState':'replaceState'](next,'',target.href);remember();refresh();return true;
  }
  function navigateBack() {
    if (traversal || !predecessor()) return false;
    traversal=true;refresh();history.back();return true;
  }
  function registerContext(name,definition) {
    contexts.set(name,definition);
    if(currentRecord()?.context===name&&!definition.urlManaged&&!definition.isOpen?.()){syncing=true;try{definition.open?.();}finally{syncing=false;}}
    refresh();
    return () => contexts.delete(name);
  }
  function enterContext(name) {
    if (syncing || suspended || traversal || currentRecord()?.context === name) { refresh(); return; }
    writeState(history.state,location.href,{mode:'push',context:name});
  }
  function leaveContext(name) {
    refresh();
    if (syncing || suspended || currentRecord()?.context !== name) return false;
    return navigateBack();
  }
  function ensureViewer(name,plainUrl,extra={}) {
    let record=currentRecord();
    for(let depth=0;record&&depth<12;depth++){
      if(record.context===name&&sameUrl(record.url,location.href))return;
      if(!record.context)break;record=journal.records[record.parent];
    }
    const selected=location.href,old={...(history.state || {})};
    writeState({...old,jsaModalEntry:false,jsaCollectionEntry:false},plainUrl,{mode:'replace',context:null});
    writeState({...old,...extra},selected,{mode:'push',context:name});
  }
  function contextOpen() {
    const current=currentRecord()?.context, preferred=current && contexts.get(current);
    if (preferred?.isOpen?.()) return preferred;
    return [...contexts.values()].reverse().find(item=>item.isOpen?.());
  }
  function back() {
    if (traversal) return;
    const open=contextOpen();
    if (open) { open.close?.(); refresh(); return; }
    if (navigateBack()) return;
    const target=fallback();
    // replace, rather than push, prevents a direct-link fallback loop.
    if(target) location.replace(target);
  }
  function backButton(className='') {
    const button=document.createElement('button');button.type='button';button.className='public-back '+className;button.dataset.publicBack='';button.dataset.feature='navigation';
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h13"/></svg><span></span>';
    button.onclick=back;return button;
  }
  function installButton() {
    const controls=document.querySelector('header .controls');
    if(controls&&!controls.querySelector('[data-public-back]')){const button=backButton('public-page-back');button.id='public-back';controls.prepend(button);}
  }
  function dialogButton(dialog) {
    if(dialog.querySelector('[data-public-back]')) return;
    let head=dialog.querySelector('.photo-dialog-bar,.collection-view-header,.ajtech-dialog-head,.feedback-dialog-head');
    if(!head){head=document.createElement('div');head.className='public-dialog-navigation';const close=dialog.querySelector('#owner-close,#memorial-close');if(close)head.append(close);dialog.prepend(head);}
    head.classList.add('has-public-back');head.prepend(backButton('public-dialog-back'));
  }
  function watchDialog(dialog,options={}) {
    if(!dialog||watched.has(dialog))return;watched.add(dialog);
    dialogButton(dialog);
    const name='dialog:'+dialog.id;
    registerContext(name,{dialog,isOpen:()=>dialog.open,open:()=>{if(window.JSA_PUBLIC_CONTROLS?.elementEnabled(dialog,content)!==false){options.beforeOpen?.();if(!dialog.open)dialog.showModal();options.afterOpen?.();}},close:()=>{dialog.close();leaveContext(name);}});
    new MutationObserver(()=>{if(dialog.open){if(!syncing)enterContext(name);}refresh();}).observe(dialog,{attributes:true,attributeFilter:['open']});
    dialog.addEventListener('close',()=>{if(!dialog.open)leaveContext(name);refresh();});
    if(dialog.open)enterContext(name);
  }
  function refresh() {
    installButton();
    for(const button of document.querySelectorAll('[data-public-back]')) {
      const inDialog=button.closest('dialog'),canGo=Boolean(contextOpen()||predecessor()||fallback());
      button.hidden=!enabled()||(!inDialog&&!canGo);button.disabled=traversal;
      button.querySelector('span').textContent=t('Back','واپس');
      const label=contextOpen()?t('Back — close the current view','واپس — موجودہ منظر بند کریں'):predecessor()?t('Back to the previous page','پچھلے صفحے پر واپس جائیں'):t('Back to an available page','دستیاب صفحے پر واپس جائیں');
      button.setAttribute('aria-label',label);button.title=label;
    }
  }
  function syncContext(previous,next) {
    const old=previous?.context,now=next?.context;
    syncing=true;
    try {
      if(old&&old!==now){const context=contexts.get(old);if(context&&!context.urlManaged&&context.isOpen?.())context.close?.();}
      if(now&&old!==now){const context=contexts.get(now);if(context&&!context.urlManaged&&!context.isOpen?.())context.open?.();}
    } finally { syncing=false; }
  }
  function onPop(event) {
    const before=snapshot,previous=before?.record;let current=currentRecord(event.state);
    traversal=false;
    const preserve=previous?.context&&contexts.get(previous.context)?.preserveUrl&&previous.context!==current?.context;
    if(preserve&&current&&previous.parent===current.id){
      const state=recordState({...history.state,...before.state},before.url,{parent:current.parent,context:current.context,recordId:current.id});
      history.replaceState(state,'',before.url);current=currentRecord();
    }
    event.jsaPublicContextTraversal=Boolean(before&&before.url===location.href&&(previous?.context||current?.context));
    syncContext(previous,current);remember();refresh();
    const callback=afterTraversal;afterTraversal=null;if(callback)callback();
  }
  function suspend(){
    if(!suspended)suspendedScroll={x:window.scrollX,y:window.scrollY};
    suspended=true;suspendedDialogs=[...new Set([...suspendedDialogs,...[...document.querySelectorAll('dialog[open]')].map(dialog=>dialog.id)])];
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  }
  function resume(){
    if(!suspended||document.documentElement.dataset.contentState!=='ready')return;suspended=false;
    const wanted=new Set();let record=currentRecord();
    for(let depth=0;record?.context&&depth<12;depth++){wanted.add(record.context);record=journal.records[record.parent];}
    syncing=true;
    try{for(const [name,definition]of contexts)if(wanted.has(name)&&definition.dialog&&suspendedDialogs.includes(definition.dialog.id))definition.open?.();}finally{syncing=false;}
    if(suspendedScroll)window.scrollTo({left:suspendedScroll.x,top:suspendedScroll.y,behavior:'instant'});
    suspendedDialogs=[];suspendedScroll=null;remember();refresh();
  }
  journal=loadJournal();
  let existing=currentRecord();
  if(!existing||!sameUrl(existing.url,location.href)){
    const pending=journal.pending;
    let parent=null;
    if(history.length>1&&pending&&Date.now()-pending.at<30000&&sameUrl(pending.target,location.href)&&journal.records[pending.from]&&sameUrl(document.referrer,pending.source,false))parent=pending.from;
    history.replaceState(recordState(history.state,location.href,{parent}),'',location.href);
  }
  journal.pending=null;saveJournal();remember();
  window.addEventListener('popstate',onPop);
  window.addEventListener('pageshow',event=>{journal=loadJournal();remember();refresh();if(!event.persisted)resume();});
  window.addEventListener('pagehide',()=>{remember();saveJournal();suspend();});
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[href]');
    if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.hasAttribute('download')||(link.target&&link.target.toLowerCase()!=='_self'))return;
    const target=siteUrl(link.href),source=new URL(location.href);
    if(!target||!allowed(target.href)||link.hasAttribute('data-route-off')||window.JSA_PUBLIC_CONTROLS?.elementEnabled(link,content)===false)return;
    if(routeFile(target)===routeFile(source)&&target.search===source.search&&target.hash!==source.hash)return;
    const go=()=>{const current=currentRecord();if(current){journal.pending={from:current.id,source:location.href,target:target.href,at:Date.now()};saveJournal();}location.assign(target.href);};
    const current=currentRecord(),context=current?.context&&contexts.get(current.context);
    if(context&&!context.urlManaged&&predecessor()){
      event.preventDefault();context.close?.();
      if(!traversal)navigateBack();
      if(traversal)afterTraversal=()=>{if(!sameUrl(target.href,location.href))go();};else if(!sameUrl(target.href,location.href))go();
      return;
    }
    if(sameUrl(target.href,source.href)){event.preventDefault();return;}
    // Do not replace normal anchor behavior. The next document claims this
    // short-lived marker only if its same-origin referrer also matches.
    queueMicrotask(()=>{if(event.defaultPrevented)return;const record=currentRecord();if(record){journal.pending={from:record.id,source:location.href,target:target.href,at:Date.now()};saveJournal();}});
  });
  new MutationObserver(()=>refresh()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{const feedback=document.querySelector('#feedback-dialog');if(feedback)watchDialog(feedback);}).observe(document.body,{childList:true});
  let feedbackGuard=false;
  const hasFeedbackDraft=()=>[...document.querySelectorAll('#feedback-dialog input:not([name="website"]),#feedback-dialog textarea,#feedback-dialog select')].some(field=>field.type==='checkbox'?field.checked:Boolean(field.value?.trim()));
  const protectFeedback=event=>{if(hasFeedbackDraft()){event.preventDefault();event.returnValue='';}};
  document.addEventListener('input',event=>{if(event.target.closest?.('.feedback-form')&&!feedbackGuard){feedbackGuard=true;window.addEventListener('beforeunload',protectFeedback);}});
  document.addEventListener('change',event=>{if(event.target.closest?.('.feedback-form')&&!feedbackGuard){feedbackGuard=true;window.addEventListener('beforeunload',protectFeedback);}});
  document.addEventListener('reset',event=>{if(event.target.matches?.('.feedback-form'))queueMicrotask(()=>{if(!hasFeedbackDraft()){feedbackGuard=false;window.removeEventListener('beforeunload',protectFeedback);}});});
  document.addEventListener('jsa:public-rendered',event=>{content=event.detail?.content||content;refresh();});
  window.JSA_PUBLIC_NAVIGATION=Object.freeze({configure(value){content=value;refresh();},writeState,registerContext,enterContext,leaveContext,ensureViewer,watchDialog,dialogButton,refresh,back,suspend,resume,isContextTraversal:event=>event.jsaPublicContextTraversal===true,canBack:()=>Boolean(predecessor())});
  installButton();refresh();
})();
