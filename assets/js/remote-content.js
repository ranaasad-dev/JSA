/* Confirm current content on entry; check only its version during quiet refreshes. */
(()=>{
'use strict';
const root=document.documentElement;
const REQUEST_TIMEOUT=15000, REFRESH_AFTER=60000;
let current=null, stamp=null, pending=null, lastConfirmed=0, renderTimer=null, pollTimer=null, hasRendered=false, departed=false;

function updateStatus(){
 const state=root.dataset.contentState, panel=document.querySelector('#site-content-state');
 document.body?.setAttribute('aria-busy',String(state==='loading'));
 if(panel){
  panel.hidden=state==='ready';
  panel.querySelector('[data-state-loading]').hidden=state!=='loading';
  panel.querySelector('[data-state-error]').hidden=state!=='error';
  panel.querySelector('[data-state-retry]').hidden=state!=='error';
 }
 const notice=document.querySelector('#site-refresh-notice');
 if(notice){
  notice.hidden=state!=='ready'||root.dataset.contentRefresh!=='error';
  const label=notice.querySelector('span');
  if(label)label.textContent=root.lang==='ur'?'تازہ معلومات کی تصدیق نہیں ہو سکی۔ آخری تصدیق شدہ معلومات دکھائی جا رہی ہیں۔':'Could not confirm updates. Showing the last confirmed information.';
  const button=notice.querySelector('button');
  if(button)button.textContent=root.lang==='ur'?'دوبارہ کوشش کریں':'Retry';
 }
}
function setState(state){root.dataset.contentState=state;updateStatus()}
function fail(){clearTimeout(renderTimer);setState('error')}
function schedule(){
 clearTimeout(pollTimer);
 if(!departed&&hasRendered)pollTimer=setTimeout(()=>{refreshIfDue();schedule()},REFRESH_AFTER);
}
function rendered(){
 if(!current)return;
 clearTimeout(renderTimer);hasRendered=true;
 root.dataset.contentRefresh='ready';setState('ready');schedule();
}
function applyAppearance(content){
 const appearance=content.appearance;
 try{
  if(window.JSA_FEATURES?.enabled(content,'languageSwitch')===false||!localStorage.getItem('joyia-language')){
   root.lang=appearance.defaultLanguage;root.dir=root.lang==='ur'?'rtl':'ltr';
  }
  if(window.JSA_FEATURES?.enabled(content,'themeSwitch')===false||!localStorage.getItem('joyia-theme'))root.dataset.theme=appearance.defaultTheme;
 }catch(e){root.lang=appearance.defaultLanguage;root.dir=root.lang==='ur'?'rtl':'ltr';root.dataset.theme=appearance.defaultTheme;}
 window.JSA_THEME.apply(root,appearance,root.dataset.theme);
 root.style.setProperty('--body-font-size',appearance.fontSize+'px');
 root.dataset.menuLayout=appearance.menuLayout;root.dataset.font=appearance.font;root.dataset.headingStyle=appearance.headingStyle;
}
async function readPublished(versionOnly=false){
 const cfg=window.JSA_CONFIG, model=window.JSA_MODEL;
 if(!cfg?.url||!cfg?.key||!model||!window.JSA_THEME)throw Error('Content configuration unavailable');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT);
 try{
  const url=new URL('/rest/v1/jsa_content',cfg.url);
  url.searchParams.set('id','eq.website');url.searchParams.set('select',versionOnly?'updated_at':'content,updated_at');
  const response=await fetch(url.href,{headers:{apikey:cfg.key},signal:controller.signal,cache:'no-store',credentials:'omit'});
  if(!response.ok)throw Error('Content request failed');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length!==1||!rows[0]||typeof rows[0].updated_at!=='string')throw Error('Published content unavailable');
  if(versionOnly)return {stamp:rows[0].updated_at};
  if(!rows[0].content||typeof rows[0].content!=='object')throw Error('Published content unavailable');
  return {content:model.validate(model.normalize(rows[0].content)),stamp:rows[0].updated_at};
 }finally{clearTimeout(timer)}
}
function refresh(initial=false,versionOnly=false){
 if(pending)return pending;
 const quiet=hasRendered&&root.dataset.contentState==='ready';
 if(!quiet)setState('loading');
 root.dataset.contentRefresh='loading';updateStatus();
 pending=(async()=>{
  if(versionOnly&&current&&stamp){
   const version=await readPublished(true);
   if(version.stamp===stamp){lastConfirmed=Date.now();root.dataset.contentRefresh='ready';updateStatus();return current;}
  }
  const record=await readPublished(),next=record.content;
  // Keep focus, scroll, image loads and open controls when nothing changed.
  if(current&&hasRendered&&JSON.stringify(next)===JSON.stringify(current)){
   stamp=record.stamp;lastConfirmed=Date.now();rendered();return current;
  }
  if(current){for(const key of Object.keys(current))delete current[key];Object.assign(current,next);}else current=next;
  stamp=record.stamp;window.SITE_CONTENT=current;applyAppearance(current);lastConfirmed=Date.now();
  clearTimeout(renderTimer);renderTimer=setTimeout(fail,10000);
  if(!initial)document.dispatchEvent(new Event('jsa:content-updated'));
  return current;
 })().catch(()=>{
  if(quiet){root.dataset.contentRefresh='error';updateStatus();}else fail();
  return null;
 }).finally(()=>{pending=null;schedule()});
 return pending;
}
function retry(){if(!hasRendered){window.location.reload();return}refresh()}
function refreshIfDue(){
 if(document.visibilityState==='hidden'||pending||departed)return;
 if(root.dataset.contentState==='error'){retry();return;}
 if(current&&Date.now()-lastConfirmed>=REFRESH_AFTER)refresh(false,true);
}
window.JSA_PUBLIC_CONTENT={refresh:()=>refresh(),check:()=>refresh(false,true),rendered,fail};
window.JSA_CONTENT_READY=refresh(true);
function bindStatus(){
 // This small notice never replaces a usable page after a background timeout.
 if(document.createElement&&document.body&&!document.querySelector('#site-refresh-notice')){
  const notice=document.createElement('div');notice.id='site-refresh-notice';notice.hidden=true;notice.setAttribute('role','status');
  const label=document.createElement('span'),button=document.createElement('button');button.type='button';button.addEventListener('click',retry);
  notice.append(label,button);document.body.prepend(notice);
 }
 updateStatus();document.querySelector('[data-state-retry]')?.addEventListener('click',retry);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindStatus,{once:true});else bindStatus();
document.addEventListener('visibilitychange',refreshIfDue);
window.addEventListener('focus',refreshIfDue);
window.addEventListener('online',()=>{if(!pending){if(hasRendered)refresh();else retry()}});
window.addEventListener('pagehide',()=>{departed=true;clearTimeout(pollTimer);setState('loading')});
window.addEventListener('pageshow',event=>{departed=false;if(event.persisted){if(hasRendered)refresh();else retry()}else schedule()});
})();
