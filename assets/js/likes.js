/* Property interest, not verified unique people. All totals come from Supabase. */
(() => {
  'use strict';
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const states=new Map(),bindings=new Set();
  let readyContent=null,token=null,timer=null,inFlight=false,queued=false;
  function randomKey(){
    if(crypto.randomUUID)return crypto.randomUUID();
    const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
    const h=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
    return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
  }
  function clientKey(){
    if(token)return token;
    try{const saved=localStorage.getItem('jsa-like-browser');token=UUID.test(saved||'')?saved:randomKey();localStorage.setItem('jsa-like-browser',token);}
    catch(_){token=randomKey();}
    return token;
  }
  function getContent(binding){return typeof binding?.options.content==='function'?binding.options.content():binding?.options.content||readyContent||window.SITE_CONTENT;}
  function enabled(content,key){return !!content&&window.JSA_FEATURES?.enabled(content,key)===true;}
  function language(binding){return (typeof binding.options.lang==='function'?binding.options.lang():document.documentElement.lang)==='ur'?'ur':'en';}
  function visible(binding){return binding.button.isConnected&&!binding.button.closest('[hidden]')&&!binding.button.closest('dialog:not([open])');}
  function state(key){if(!states.has(key))states.set(key,{liked:false,total:null,known:false,busy:false,error:false,stamp:0,version:0});return states.get(key);}
  async function rpc(name,body){
    const cfg=window.JSA_CONFIG;if(!cfg?.url||!cfg?.key)throw Error('unavailable');
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const response=await fetch(new URL('/rest/v1/rpc/'+name,cfg.url),{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',cache:'no-store',signal:controller.signal});
      const data=await response.json().catch(()=>null);
      if(!response.ok||!Array.isArray(data))throw Error(data?.message||'unavailable');return data;
    }finally{clearTimeout(timeout);}
  }
  function draw(binding){
    const s=state(binding.key),ur=language(binding)==='ur',C=getContent(binding),active=enabled(C,'propertyLikes');
    binding.button.hidden=!active;binding.note.hidden=!active||!s.error;
    binding.button.disabled=s.busy;binding.button.setAttribute('aria-busy',String(s.busy));
    binding.button.setAttribute('aria-pressed',String(s.known&&s.liked));
    binding.icon.textContent=s.known&&s.liked?'♥':'♡';
    binding.label.textContent=s.busy?(ur?'محفوظ ہو رہا ہے…':'Saving…'):(s.known&&s.liked?(ur?'پسند کیا':'Liked'):(ur?'پسند کریں':'Like'));
    const show=enabled(C,'showLikeCounts')&&s.known&&Number.isFinite(s.total);
    binding.count.hidden=!show;binding.count.textContent=show?String(s.total):'';
    binding.button.title=ur?'پراپرٹی پسند کریں یا پسند واپس لیں':'Like or unlike this property';
    binding.note.textContent=ur?'لائک محفوظ نہیں ہو سکا۔ دوبارہ کوشش کریں۔':'Like could not be saved. Please try again.';
  }
  function drawAll(key){for(const b of bindings){if(!b.button.isConnected){bindings.delete(b);continue;}if(!key||b.key===key)draw(b);}}
  function accept(rows,versions){
    for(const row of rows){if(!row||typeof row.property_key!=='string'||typeof row.liked!=='boolean')continue;
      const s=state(row.property_key);if(versions&&(versions.get(row.property_key)!==s.version||s.busy))continue;s.liked=row.liked;s.total=row.total===null?null:Number(row.total);s.known=true;s.error=false;s.stamp=Date.now();
    }
    drawAll();
  }
  async function flush(){
    if(inFlight){queued=true;return;}inFlight=true;queued=false;
    try{
      const keys=[...new Set([...bindings].filter(b=>visible(b)&&enabled(getContent(b),'propertyLikes')&&!state(b.key).busy&&(Date.now()-state(b.key).stamp>30000)).map(b=>b.key))];
      for(let start=0;start<keys.length;start+=50){
        const batch=keys.slice(start,start+50),versions=new Map(batch.map(key=>[key,state(key).version]));
        const rows=await rpc('jsa_property_like_state',{p_keys:batch,p_client_key:clientKey()});
        // Set stamps for unreturned keys too (removed/hidden listings must not spin).
        for(const key of batch)if(versions.get(key)===state(key).version)state(key).stamp=Date.now();accept(rows,versions);
      }
    }catch(_){/* A missing/offline Like service never changes property loading. */}
    finally{inFlight=false;if(queued)schedule();}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(flush,50);}
  async function toggle(binding){
    const s=state(binding.key);if(s.busy||!enabled(getContent(binding),'propertyLikes'))return;
    s.busy=true;s.version++;s.error=false;drawAll(binding.key);
    try{
      // An unloaded/failed initial state must be read before deciding Like/Unlike.
      if(!s.known){const rows=await rpc('jsa_property_like_state',{p_keys:[binding.key],p_client_key:clientKey()});accept(rows);if(!s.known)throw Error('unavailable');}
      const rows=await rpc('jsa_set_property_like',{p_property_key:binding.key,p_client_key:clientKey(),p_liked:!s.liked});
      if(!rows.some(row=>row.property_key===binding.key&&typeof row.liked==='boolean'))throw Error('unavailable');accept(rows);
    }catch(_){s.error=true;}
    finally{s.busy=false;drawAll(binding.key);}
  }
  function mount(container,options={}){
    if(!container?.append)return null;
    const key=String(options.propertyUid||options.property?.uid||options.propertyRef||options.property?.id||'');
    if(!key||key.length>100)return null;
    const button=document.createElement('button');button.type='button';button.className='property-like';button.dataset.propertyLike=key;button.dataset.feature='propertyLikes';
    const icon=document.createElement('span');icon.className='property-like-icon';icon.setAttribute('aria-hidden','true');
    const label=document.createElement('span'),count=document.createElement('span');count.className='property-like-count';count.hidden=true;
    button.append(icon,label,count);
    const note=document.createElement('small');note.className='property-like-note';note.setAttribute('role','status');note.hidden=true;
    const binding={key,options,button,icon,label,count,note};bindings.add(binding);container.append(button,note);
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();toggle(binding);});draw(binding);schedule();return button;
  }
  function refresh(contentOrScope){
    if(contentOrScope&&typeof contentOrScope==='object'&&!contentOrScope.nodeType&&Array.isArray(contentOrScope.gallery))readyContent=contentOrScope;
    drawAll();schedule();
  }
  window.JSA_LIKES=Object.freeze({mount,refresh});
  Promise.resolve(window.JSA_CONTENT_READY).then(C=>{readyContent=C;refresh();}).catch(()=>{});
  document.addEventListener('jsa:content-updated',()=>{for(const s of states.values())s.stamp=0;refresh(window.SITE_CONTENT);});
  new MutationObserver(()=>drawAll()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('focus',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
})();
