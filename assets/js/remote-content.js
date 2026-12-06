/* Public pages render only a confirmed, current Supabase record. */
(()=>{
'use strict';
const root=document.documentElement;
const REQUEST_TIMEOUT=15000, REFRESH_AFTER=60000;
let current=null, pending=null, lastConfirmed=0, renderTimer=null, hasRendered=false;

function updateStatus(){
 const state=root.dataset.contentState, panel=document.querySelector('#site-content-state');
 document.body?.setAttribute('aria-busy',String(state==='loading'));
 if(!panel)return;
 panel.hidden=state==='ready';
 panel.querySelector('[data-state-loading]').hidden=state!=='loading';
 panel.querySelector('[data-state-error]').hidden=state!=='error';
 panel.querySelector('[data-state-retry]').hidden=state!=='error';
}
function setState(state){root.dataset.contentState=state;updateStatus()}
function fail(){
 clearTimeout(renderTimer);
 setState('error');
 // Do not print response data, keys, or restore an older bundled record.
}
function rendered(){
 if(!current)return;
 clearTimeout(renderTimer);
 hasRendered=true;
 setState('ready');
}
function applyAppearance(content){
 const appearance=content.appearance;
 try{
  if(window.JSA_FEATURES?.enabled(content,'languageSwitch')===false||!localStorage.getItem('joyia-language')){
   root.lang=appearance.defaultLanguage;
   root.dir=root.lang==='ur'?'rtl':'ltr';
  }
  if(window.JSA_FEATURES?.enabled(content,'themeSwitch')===false||!localStorage.getItem('joyia-theme'))root.dataset.theme=appearance.defaultTheme;
 }catch(e){root.lang=appearance.defaultLanguage;root.dir=root.lang==='ur'?'rtl':'ltr';root.dataset.theme=appearance.defaultTheme;}
 root.style.setProperty('--gold',appearance.accent);
 root.style.setProperty('--navy',appearance.brandColor);
 root.style.setProperty('--body-font-size',appearance.fontSize+'px');
 root.dataset.menuLayout=appearance.menuLayout;
 root.dataset.font=appearance.font;
 root.dataset.headingStyle=appearance.headingStyle;
}
async function readPublished(){
 const cfg=window.JSA_CONFIG, model=window.JSA_MODEL;
 if(!cfg?.url||!cfg?.key||!model)throw Error('Content configuration unavailable');
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT);
 try{
  const url=new URL('/rest/v1/jsa_content',cfg.url);
  url.searchParams.set('id','eq.website');
  url.searchParams.set('select','content,updated_at');
  const response=await fetch(url.href,{
   headers:{apikey:cfg.key},signal:controller.signal,cache:'no-store',credentials:'omit'
  });
  if(!response.ok)throw Error('Content request failed');
  // Keep the timeout active through body parsing, not just response headers.
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length!==1||!rows[0]?.content||typeof rows[0].content!=='object')throw Error('Published content unavailable');
  return model.validate(model.normalize(rows[0].content));
 }finally{clearTimeout(timer)}
}
function refresh(initial=false){
 if(pending)return pending;
 setState('loading');
 pending=readPublished().then(next=>{
  if(current){
   // Replacement, not a merge: removed properties and fields must stay removed.
   for(const key of Object.keys(current))delete current[key];
   Object.assign(current,next);
  }else current=next;
  window.SITE_CONTENT=current;
  applyAppearance(current);
  lastConfirmed=Date.now();
  // The application reveals the page only after filling every dynamic section.
  clearTimeout(renderTimer);
  renderTimer=setTimeout(fail,10000);
  if(!initial)document.dispatchEvent(new Event('jsa:content-updated'));
  return current;
 }).catch(()=>{fail();return null}).finally(()=>{pending=null});
 return pending;
}
function retry(){
 // Until the app has rendered once, a refetch alone cannot repair missing handlers.
 if(!hasRendered){window.location.reload();return}
 refresh();
}
function refreshIfDue(){
 if(document.visibilityState==='hidden'||pending)return;
 if(root.dataset.contentState==='error'){retry();return}
 if(current&&Date.now()-lastConfirmed>=REFRESH_AFTER)refresh();
}
window.JSA_PUBLIC_CONTENT={refresh:()=>refresh(),rendered,fail};
window.JSA_CONTENT_READY=refresh(true);
function bindStatus(){
 updateStatus();
 document.querySelector('[data-state-retry]')?.addEventListener('click',retry);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindStatus,{once:true});else bindStatus();
document.addEventListener('visibilitychange',refreshIfDue);
window.addEventListener('focus',refreshIfDue);
window.addEventListener('online',()=>{if(!pending){if(hasRendered)refresh();else retry()}});
// Hide a departing page before the browser snapshots it for back/forward cache.
window.addEventListener('pagehide',()=>setState('loading'));
window.addEventListener('pageshow',event=>{if(event.persisted){if(hasRendered)refresh();else retry()}});
})();
