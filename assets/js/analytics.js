/* Private aggregate reports. No raw queries, names, IPs or phone numbers are sent. */
(() => {
  'use strict';
  const events=new Set(['page_view','search','property_open','whatsapp_click','call_click']);
  const pages=new Set(['home','gallery','advertisements','owner','contact','office']);
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const recent=new Map();let C=null,memorySession=null;
  const ready=Promise.resolve(window.JSA_CONTENT_READY).then(content=>{C=content;return C;}).catch(()=>null);
  function randomKey(){
    if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
    const h=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
  }
  function session(){
    const now=Date.now();let record=memorySession;
    try{record=JSON.parse(localStorage.getItem('jsa-visit-session'))||record;}catch(_){}
    if(!record||!UUID.test(record.id||'')||!Number.isFinite(record.last)||record.last>now||now-record.last>1800000)record={id:randomKey(),last:now};
    record.last=now;memorySession=record;try{localStorage.setItem('jsa-visit-session',JSON.stringify(record));}catch(_){}return record.id;
  }
  function page(){return document.body?.dataset.page||'';}
  function isEnabled(key){return window.JSA_FEATURES?.enabled(C,key)===true;}
  async function track(name,data={}){
    try{
      await ready;
      if(!events.has(name)||!pages.has(page())||!C||!isEnabled('analytics')||navigator.doNotTrack==='1'||window.doNotTrack==='1')return false;
      if(window.JSA_FEATURES.pageEnabled(C,page())===false)return false;
      if(name==='search'&&!isEnabled('propertySearch'))return false;
      const key=String(data.propertyKey||data.propertyRef||'').slice(0,100);
      if(name==='property_open'&&!key)return false;
      const result=name==='search'?Number(data.results):null;
      if(name==='search'&&(!Number.isInteger(result)||result<0||result>100000))return false;
      const now=Date.now(),signature=[name,page(),key,name==='search'?result:''].join('|');
      if(now-(recent.get(signature)||0)<1500)return false;
      recent.set(signature,now);for(const [k,stamp] of recent)if(now-stamp>60000)recent.delete(k);
      const cfg=window.JSA_CONFIG;if(!cfg?.url||!cfg?.key)return false;
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
      try{
        const response=await fetch(new URL('/rest/v1/rpc/jsa_track_analytics',cfg.url),{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify({p_session:session(),p_event:name,p_page:page(),p_property_ref:key,p_result_count:result}),credentials:'omit',cache:'no-store',keepalive:true,signal:controller.signal});
        return response.ok&&(await response.json().catch(()=>false))===true;
      }finally{clearTimeout(timeout);}
    }catch(_){return false;}
  }
  function phone(url){try{const u=new URL(url,document.baseURI);return (u.protocol==='tel:'?u.pathname:u.searchParams.get('phone')||u.pathname).replace(/\D/g,'');}catch(_){return '';}}
  function contactClick(event){
    const a=event.target?.closest?.('a[href]');if(!a||!C||a.closest('[hidden]'))return;
    let u;try{u=new URL(a.href,document.baseURI);}catch(_){return;}
    let name='';
    if(u.protocol==='tel:'&&phone(a.href)&&phone(a.href)===phone(C.call)&&isEnabled('call'))name='call_click';
    if(['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(u.hostname)&&phone(a.href)&&phone(a.href)===phone(C.whatsapp)&&isEnabled('whatsapp'))name='whatsapp_click';
    if(name){const item=a.closest('[data-property-key],[data-property-ref],[data-property-id]');track(name,{propertyKey:a.dataset.propertyKey||item?.dataset.propertyKey||a.dataset.propertyRef||item?.dataset.propertyRef||item?.dataset.propertyId||''});}
  }
  window.JSA_ANALYTICS=Object.freeze({track});
  document.addEventListener('click',contactClick,{capture:true});
  document.addEventListener('jsa:content-updated',()=>{C=window.SITE_CONTENT||C;});
  ready.then(()=>track('page_view')).catch(()=>{});
})();
