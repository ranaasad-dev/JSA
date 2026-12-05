/* Business chrome uses only the confirmed, published logo, never an editor draft. */
(()=>{
'use strict';
const script=document.currentScript;
const siteRoot=new URL('../../',script.src);
let generation=0,request=null,loadedUrl='';
const logos=()=>document.querySelectorAll('[data-brand-logo],[data-image="logo"]');
const icons=()=>document.querySelectorAll('link[rel="icon"]');

function clear(){
 logos().forEach(image=>{image.hidden=true;image.removeAttribute('src');image.removeAttribute('srcset')});
 icons().forEach(icon=>{icon.href='data:,'});
}
function logoUrl(value){
 if(typeof value!=='string'||!value||/[\u0000-\u0020\\]/.test(value))return '';
 try{
  if(/^https:\/\//i.test(value)){
   const url=new URL(value);
   return url.username||url.password?'':url.href;
  }
  if(!/^assets\/images\/[\w./%-]+$/i.test(value))return '';
  const url=new URL(value,siteRoot),imagesRoot=new URL('assets/images/',siteRoot);
  return url.origin===imagesRoot.origin&&url.pathname.startsWith(imagesRoot.pathname)?url.href:'';
 }catch(e){return ''}
}
function show(url,version){
 if(version!==generation)return false;
 logos().forEach(image=>{image.src=url;image.hidden=false});
 icons().forEach(icon=>{icon.href=url});
 loadedUrl=url;
 return true;
}
function cancelRequest(){
 if(request){request.controller.abort();request=null}
}
function applyPublished(record){
 const version=++generation;
 cancelRequest();
 const url=logoUrl(record?.logo);
 if(url&&url===loadedUrl)return Promise.resolve(show(url,version));
 clear();
 if(!url)return Promise.resolve(false);
 return new Promise(resolve=>{
  const image=new Image();image.decoding='async';
  image.onload=async()=>{
   // Decode before revealing the shared logo; a failed image never restores an old logo.
   try{if(image.decode)await image.decode()}catch(e){}
   resolve(show(url,version));
  };
  image.onerror=()=>resolve(false);
  image.src=url;
 });
}
function refresh(){
 if(request&&request.version===generation)return request.promise;
 const version=++generation;
 cancelRequest();clear();
 const cfg=window.JSA_CONFIG;
 if(!cfg?.url||!cfg?.key)return Promise.resolve(false);
 const controller=new AbortController(),current={version,controller,promise:null};
 request=current;
 current.promise=(async()=>{
  const timer=setTimeout(()=>controller.abort(),10000);
  try{
   const url=new URL('/rest/v1/jsa_content',cfg.url);
   url.searchParams.set('id','eq.website');
   url.searchParams.set('select','logo:content->>logo,updated_at');
   const response=await fetch(url.href,{headers:{apikey:cfg.key},credentials:'omit',cache:'no-store',signal:controller.signal,referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('Published branding unavailable');
   const rows=await response.json();
   if(version!==generation)return false;
   if(!Array.isArray(rows)||rows.length!==1||!rows[0]||typeof rows[0]!=='object')throw Error('Published branding unavailable');
   request=null;
   return applyPublished(rows[0]);
  }catch(e){if(version===generation)clear();return false}
  finally{clearTimeout(timer);if(request===current)request=null}
 })();
 return current.promise;
}

window.JSA_BRANDING={applyPublished,refresh};
clear();
if(window.JSA_CONTENT_READY&&typeof window.JSA_CONTENT_READY.then==='function'){
 // Public pages already fetch the published record. Do not make a second request.
 const initial=generation;
 window.JSA_CONTENT_READY.then(record=>{if(initial===generation)return applyPublished(record)}).catch(()=>{if(initial===generation)return applyPublished(null)});
 document.addEventListener('jsa:content-updated',()=>{void applyPublished(window.SITE_CONTENT)});
}else void refresh();
})();
