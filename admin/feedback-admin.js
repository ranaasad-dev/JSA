/* Private moderation screen; all reads and writes are additionally protected by RLS. */
(() => {
  'use strict';
  let currentRun=0;
  function render({container,client,content,lang='en',requireAdmin,message,task}){
    const run=++currentRun,t=(en,ur)=>lang==='ur'?ur:en;
    const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
    const intro=el('p',t('New reviews stay private until you approve them. Approve, reject or permanently delete a review.','نئی آرا آپ کی منظوری تک نجی رہتی ہیں۔ آپ منظور، مسترد یا مستقل حذف کر سکتے ہیں۔'));
    const toolbar=el('div',null,'feedback-admin-toolbar'),filter=el('select');filter.setAttribute('aria-label',t('Review status','رائے کی حیثیت'));
    for(const [value,en,ur] of [['pending','Pending approval','منظوری کی منتظر'],['approved','Approved','منظور شدہ'],['rejected','Rejected','مسترد شدہ'],['all','All reviews','تمام آرا']]){const option=el('option',t(en,ur));option.value=value;filter.append(option);}
    const refresh=el('button',t('Refresh','تازہ کریں'));refresh.type='button';toolbar.append(filter,refresh);
    const status=el('p');status.setAttribute('role','status');
    const list=el('div',null,'feedback-admin-list'),paging=el('div',null,'actions');
    const previous=el('button',t('Previous','پچھلی')),next=el('button',t('Next','اگلی'));previous.type=next.type='button';paging.append(previous,next);
    container.append(intro,toolbar,status,list,paging);
    let page=0,busy=false;const size=12;
    function active(){return run===currentRun&&container.isConnected;}
    async function load(){
      if(busy)return;busy=true;refresh.disabled=true;filter.disabled=true;previous.disabled=true;next.disabled=true;status.textContent=t('Loading reviews…','آرا لوڈ ہو رہی ہیں…');
      try{
        requireAdmin();let query=client.from('jsa_feedback').select('id,display_name,city,rating,message,property_ref,status,created_at,reviewed_at').order('created_at',{ascending:false}).range(page*size,page*size+size);
        if(filter.value!=='all')query=query.eq('status',filter.value);
        const {data,error}=await query;if(error)throw error;if(!active())return;
        list.replaceChildren();paging.hidden=false;previous.disabled=page===0;next.disabled=data.length<=size;status.textContent=data.length?'':t('No reviews in this list.','اس فہرست میں کوئی رائے نہیں۔');
        for(const row of data.slice(0,size)){
          const card=el('article',null,'feedback-admin-card'),meta=el('div',null,'feedback-admin-meta');
          meta.append(el('strong',row.display_name+' · '+row.rating+'/5'),el('span',row.status,'feedback-admin-status'));
          const property=content?.gallery?.find(p=>p.id===row.property_ref||p.uid===row.property_ref);
          const area=property?(window.JSA_PROPERTY_DETAILS?.locationText(property,lang)||''):'';
          card.append(meta,el('small',[row.city,row.property_ref,area,new Date(row.created_at).toLocaleDateString(lang==='ur'?'ur-PK':'en-PK')].filter(Boolean).join(' · ')),el('p',row.message));
          const actions=el('div',null,'actions');
          for(const [value,en,ur] of [['approved','Approve','منظور کریں'],['rejected','Reject','مسترد کریں'],['pending','Move to pending','دوبارہ زیرِ غور']]){
            if(row.status===value)continue;const b=el('button',t(en,ur));b.type='button';
            b.onclick=()=>task(async()=>{requireAdmin();for(const action of actions.querySelectorAll('button'))action.disabled=true;try{const {error}=await client.from('jsa_feedback').update({status:value}).eq('id',row.id);if(error)throw error;await load();message(t('Review status updated.','رائے کی حیثیت اپ ڈیٹ ہو گئی۔'));}finally{for(const action of actions.querySelectorAll('button'))action.disabled=false;}});actions.append(b);
          }
          const remove=el('button',t('Delete permanently','مستقل حذف کریں'),'danger');remove.type='button';remove.onclick=()=>task(async()=>{if(!confirm(t('Permanently delete this review?','اس رائے کو مستقل حذف کریں؟')))return;requireAdmin();for(const action of actions.querySelectorAll('button'))action.disabled=true;try{const {error}=await client.from('jsa_feedback').delete().eq('id',row.id);if(error)throw error;await load();}finally{for(const action of actions.querySelectorAll('button'))action.disabled=false;}});actions.append(remove);card.append(actions);list.append(card);
        }
      }catch(error){if(active()){list.replaceChildren();paging.hidden=true;status.textContent=t('Reviews could not load. If this is the first setup, run FEEDBACK-SETUP.sql in your existing Supabase project, then refresh.','آرا لوڈ نہیں ہو سکیں۔ پہلی بار سیٹ اپ کے لیے موجودہ Supabase پروجیکٹ میں FEEDBACK-SETUP.sql چلائیں، پھر تازہ کریں۔');}}
      finally{busy=false;refresh.disabled=false;filter.disabled=false;}
    }
    filter.onchange=()=>{page=0;paging.hidden=false;load();};refresh.onclick=()=>{paging.hidden=false;load();};previous.onclick=()=>{page=Math.max(0,page-1);load();};next.onclick=()=>{page++;load();};load();
  }
  window.JSA_FEEDBACK_ADMIN=Object.freeze({render});
})();
