/* Moderated public reviews. A failed review request never blocks the website. */
(async () => {
  'use strict';
  const C = await window.JSA_CONTENT_READY;
  if (!C || !window.JSA_FEATURES) return;
  const enabled = key => window.JSA_FEATURES.enabled(C,key);
  const lang = () => document.documentElement.lang === 'ur' ? 'ur' : 'en';
  const t = (en,ur) => lang()==='ur'?ur:en;
  const element = (tag,text,cls) => {const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
  const copy = {
    open:['Leave feedback','اپنی رائے دیں'],title:['Your feedback','آپ کی رائے'],
    intro:['Your review is checked by the admin before it is displayed.','آپ کی رائے ایڈمن کی منظوری کے بعد دکھائی جائے گی۔'],
    name:['Your display name','دکھایا جانے والا نام'],city:['City (optional)','شہر (اختیاری)'],rating:['Your rating','آپ کی ریٹنگ'],
    choose:['Choose a rating','ریٹنگ منتخب کریں'],message:['Your experience','آپ کا تجربہ'],
    consent:['I agree that my name, city, rating and review may be shown publicly after approval.','میں رضامند ہوں کہ منظوری کے بعد میرا نام، شہر، ریٹنگ اور رائے پبلک دکھائی جا سکے۔'],
    submit:['Send for approval','منظوری کے لیے بھیجیں'],reviews:['Customer reviews','صارفین کی آرا'],more:['Show more reviews','مزید آرا دیکھیں'],
    empty:['Be the first to share your experience.','اپنا تجربہ شیئر کرنے والے پہلے صارف بنیں۔'],close:['Close feedback','رائے کا فارم بند کریں']
  };
  const labels=[];
  function labelText(el,key){labels.push([el,key]);el.textContent=t(...copy[key]);return el;}
  async function rpc(name,body) {
    const cfg=window.JSA_CONFIG;if(!cfg?.url||!cfg?.key)throw Error('unavailable');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(new URL('/rest/v1/rpc/'+name,cfg.url),{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal,credentials:'omit',cache:'no-store'});
      const data=await response.json().catch(()=>null);
      if(!response.ok){const error=Error(data?.message||'unavailable');error.code=data?.code;throw error;}
      return data;
    }finally{clearTimeout(timer);}
  }
  let opener=null,submitting=false,offset=0,loaded=false,fetching=false,rows=[],lastReviewsAt=0,memoryClientKey=null;
  const dialog=element('dialog',null,'feedback-dialog');dialog.id='feedback-dialog';dialog.dataset.feature='feedback';dialog.setAttribute('aria-labelledby','feedback-title');
  const head=element('div',null,'feedback-dialog-head'),heading=labelText(element('h2'),'title'),close=element('button','×','feedback-close');heading.id='feedback-title';close.type='button';
  head.append(heading,close);dialog.append(head);
  const form=element('form',null,'feedback-form');form.append(labelText(element('p'),'intro'));
  const grid=element('div',null,'feedback-grid');
  function field(key,control,parent=grid){const wrap=element('label'),span=labelText(element('span'),key);control.id='feedback-'+key;wrap.htmlFor=control.id;wrap.append(span,control);parent.append(wrap);return control;}
  const name=field('name',element('input'));name.required=true;name.minLength=2;name.maxLength=80;name.autocomplete='name';
  const city=field('city',element('input'));city.maxLength=120;
  const rating=field('rating',element('select'));rating.required=true;const empty=labelText(element('option'),'choose');empty.value='';rating.append(empty);
  for(let n=5;n>=1;n--){const option=element('option',n+' / 5');option.value=String(n);rating.append(option);}
  form.append(grid);
  const message=field('message',element('textarea'),form);message.required=true;message.minLength=10;message.maxLength=1500;message.rows=4;
  const consentWrap=element('label',null,'feedback-consent'),consent=element('input');consent.type='checkbox';consent.required=true;consentWrap.append(consent,labelText(element('span'),'consent'));form.append(consentWrap);
  const trap=element('input');trap.name='website';trap.autocomplete='off';trap.tabIndex=-1;trap.setAttribute('aria-hidden','true');trap.className='feedback-trap';form.append(trap);
  const result=element('p',null,'feedback-result');result.setAttribute('role','status');result.setAttribute('aria-live','polite');
  const submit=labelText(element('button'),'submit');submit.type='submit';form.append(result,submit);dialog.append(form);document.body.append(dialog);
  const cityCombo=window.JSA_LOCATIONS?.attachCity(city,{content:()=>C,lang,allowCustom:false,onSelect:place=>{city.value=place.city||place.name?.en||'';}});
  close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{cityCombo?.setValue(city.value);opener?.focus({preventScroll:true});});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  function button(){const b=labelText(element('button',null,'feedback-open'),'open');b.type='button';b.dataset.feature='feedback';b.onclick=()=>{if(!enabled('feedback'))return;opener=b;dialog.showModal();name.focus();};return b;}
  const foot=document.querySelector('footer .foot');if(foot)foot.append(button());
  let section,reviewGrid,reviewStatus,more;
  if(['home','contact'].includes(document.body.dataset.page)){
    section=element('section',null,'wrap reviews-section');section.dataset.feature='reviews';section.setAttribute('aria-labelledby','reviews-title');
    const titleRow=element('div',null,'reviews-heading'),title=labelText(element('h2'),'reviews');title.id='reviews-title';titleRow.append(title,button());
    reviewGrid=element('div',null,'reviews-grid');reviewStatus=element('p',null,'reviews-status');reviewStatus.setAttribute('role','status');
    more=labelText(element('button',null,'feedback-open reviews-more'),'more');more.type='button';more.hidden=true;more.onclick=()=>loadReviews();
    section.append(titleRow,reviewStatus,reviewGrid,more);document.querySelector('#main')?.append(section);
  }
  function drawReviews(){
    if(!reviewGrid)return;reviewGrid.replaceChildren();
    for(const row of rows){
      const card=element('article',null,'review-card'),title=element('h3',row.display_name),stars=element('div','★'.repeat(row.rating)+'☆'.repeat(5-row.rating),'review-stars');
      stars.setAttribute('aria-label',row.rating+t(' out of 5',' میں سے 5'));
      card.append(title,stars);if(row.city)card.append(element('small',row.city));card.append(element('p',row.message));reviewGrid.append(card);
    }
    if(loaded&&!rows.length)reviewStatus.textContent=t(...copy.empty);
  }
  async function loadReviews({replace=false}={}){
    if(!section||!enabled('reviews')||fetching)return;fetching=true;more.disabled=true;
    try{
      const limit=replace?Math.min(24,Math.max(3,rows.length)):3;
      const incoming=await rpc('jsa_public_reviews',{p_limit:limit,p_offset:replace?0:offset});
      if(!Array.isArray(incoming))throw Error('unavailable');
      if(!enabled('reviews'))return;
      const safe=incoming.filter(row=>row&&typeof row.id==='string'&&typeof row.display_name==='string'&&typeof row.message==='string'&&Number.isInteger(row.rating)&&row.rating>=1&&row.rating<=5);
      if(replace){rows=safe;offset=incoming.length;}else{rows.push(...safe.filter(row=>!rows.some(old=>old.id===row.id)));offset+=incoming.length;}
      loaded=true;lastReviewsAt=Date.now();reviewStatus.textContent='';more.hidden=incoming.length<limit;drawReviews();
    }catch(_){reviewStatus.textContent=t('Reviews are not available right now. You can still browse properties.','اس وقت آرا دستیاب نہیں۔ آپ پراپرٹیز دیکھ سکتے ہیں۔');more.hidden=true;}
    finally{fetching=false;more.disabled=false;}
  }
  function clientKey(){
    if(memoryClientKey)return memoryClientKey;
    const make=()=>{if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);};
    try{let key=localStorage.getItem('jsa-feedback-key');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key||'')){key=make();localStorage.setItem('jsa-feedback-key',key);}memoryClientKey=key;}catch(_){memoryClientKey=make();}
    return memoryClientKey;
  }
  form.onsubmit=async event=>{
    event.preventDefault();if(submitting||!enabled('feedback')||!form.reportValidity())return;
    submitting=true;submit.disabled=true;result.setAttribute('role','status');result.textContent=t('Sending…','بھیج رہے ہیں…');
    const key=new URL(location.href).searchParams.get('property');const property=C.gallery?.find(p=>p.uid===key||p.id===key);
    try{
      const accepted=await rpc('jsa_submit_feedback',{p_display_name:name.value.trim(),p_city:city.value.trim(),p_rating:Number(rating.value),p_message:message.value.trim(),p_property_ref:property?.id||'',p_publication_consent:consent.checked,p_client_key:clientKey(),p_website:trap.value});
      if(accepted!==true)throw Error('unavailable');
      form.reset();result.textContent=t('Thank you. Your review was received and is waiting for admin approval.','شکریہ۔ آپ کی رائے موصول ہو گئی ہے اور ایڈمن کی منظوری کی منتظر ہے۔');
    }catch(error){
      result.setAttribute('role','alert');result.textContent=/wait/i.test(error.message)?t('Please wait before sending another review.','دوسری رائے بھیجنے سے پہلے کچھ انتظار کریں۔'):t('Your review could not be sent. Please try again later; your text is still here.','آپ کی رائے نہیں بھیجی جا سکی۔ کچھ دیر بعد دوبارہ کوشش کریں؛ آپ کا لکھا ہوا متن محفوظ ہے۔');
    }finally{submitting=false;submit.disabled=false;}
  };
  function update(){
    for(const [el,key] of labels)el.textContent=t(...copy[key]);
    close.setAttribute('aria-label',t(...copy.close));dialog.lang=lang();dialog.dir=lang()==='ur'?'rtl':'ltr';
    if(!enabled('feedback')&&dialog.open)dialog.close();
    window.JSA_PUBLIC_CONTROLS?.apply(C);drawReviews();
  }
  new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('jsa:content-updated',()=>{update();if(section&&enabled('reviews')&&!loaded)loadReviews();});
  function refreshReviews(){if(document.visibilityState==='hidden'||!section||!enabled('reviews')||!loaded||Date.now()-lastReviewsAt<60000)return;loadReviews({replace:true});}
  window.addEventListener('focus',refreshReviews);
  document.addEventListener('visibilitychange',refreshReviews);
  update();
  if(section){
    if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();loadReviews();}},{rootMargin:'180px'});observer.observe(section);}
    else loadReviews();
  }
})();
