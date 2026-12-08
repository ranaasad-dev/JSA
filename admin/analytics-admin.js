/* Main Admin reports. The RPC checks the authorized UUID inside Supabase. */
(() => {
  'use strict';
  let currentRun=0;
  function render({container,client,content,lang='en',requireAdmin}){
    const run=++currentRun,ur=lang==='ur',t=(en,urdu)=>ur?urdu:en;
    const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==null&&text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
    const word=value=>typeof value==='string'?value:value?.[lang]||value?.en||value?.ur||'';
    const number=value=>Math.max(0,Number(value)||0).toLocaleString('en-PK');
    const intro=el('p',t('See which properties receive attention. Visits are estimated browser sessions; WhatsApp and Call counts are button clicks, not completed conversations.','دیکھیں کن پراپرٹیز میں دلچسپی لی جا رہی ہے۔ وزٹس براؤزر سیشنز کا اندازہ ہیں؛ واٹس ایپ اور کال کی گنتی بٹن کلکس کی ہے، مکمل گفتگو کی نہیں۔'),'report-help');
    const toolbar=el('div',null,'report-toolbar'),label=el('label'),select=el('select'),refresh=el('button',t('Refresh report','رپورٹ تازہ کریں'));
    label.append(el('span',t('Reporting period','رپورٹ کی مدت')),select);refresh.type='button';
    for(const [value,en,urdu] of [['7','Last 7 days','پچھلے 7 دن'],['30','Last 30 days','پچھلے 30 دن'],['90','Last 90 days','پچھلے 90 دن']]){const option=el('option',t(en,urdu));option.value=value;select.append(option);}select.value='30';
    const status=el('p',null,'report-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    toolbar.append(label,refresh);const body=el('div');container.append(intro,toolbar,status,body);
    let loading=false;
    function active(){return run===currentRun&&container.isConnected;}
    function table(headers,rows){
      const wrapper=el('div',null,'report-table-wrap'),table=el('table',null,'report-table'),head=el('thead'),tr=el('tr'),tbody=el('tbody');
      for(const text of headers){const th=el('th',text);th.scope='col';tr.append(th);}head.append(tr);
      for(const values of rows){const row=el('tr');for(const value of values){const td=el('td');if(value?.nodeType)td.append(value);else td.textContent=String(value);row.append(td);}tbody.append(row);}
      table.append(head,tbody);wrapper.append(table);wrapper.tabIndex=0;wrapper.setAttribute('aria-label',t('Report table, scroll sideways if needed','رپورٹ کی جدول، ضرورت پر دائیں بائیں اسکرول کریں'));return wrapper;
    }
    function draw(report){
      body.replaceChildren();
      const summary=el('div',null,'report-summary');
      const metrics=[['sessions','Visits (estimated sessions)','وزٹس (سیشنز کا اندازہ)'],['page_views','Page views','صفحات دیکھے گئے'],['property_opens','Property opens','پراپرٹیز کھولی گئیں'],['searches','Searches','تلاش'],['zero_results','Searches with no results','بغیر نتائج کی تلاش'],['whatsapp_clicks','WhatsApp clicks','واٹس ایپ کلکس'],['call_clicks','Call clicks','کال کلکس']];
      for(const [key,en,urdu] of metrics){const card=el('div',null,'report-stat');card.append(el('strong',number(report.totals?.[key])),el('span',t(en,urdu)));summary.append(card);}
      const likes=el('div',null,'report-stat');likes.append(el('strong',number(report.current_likes)),el('span',t('Current Likes · all dates','موجودہ لائکس · تمام تاریخیں')));summary.append(likes);body.append(summary);
      body.append(el('p',t('Report dates: ','رپورٹ کی تاریخیں: ')+report.from+' — '+report.to+t(' · Pakistan time',' · پاکستانی وقت'),'report-help'));
      if(content&&window.JSA_FEATURES?.enabled(content,'analytics')===false)body.append(el('p',t('Visit collection is currently off. Previously collected totals remain available.','وزٹ کی نئی گنتی بند ہے۔ پہلے کی رپورٹس دستیاب ہیں۔'),'report-help'));
      const section=el('section',null,'report-sections'),heading=el('h3',t('Property interest','پراپرٹیز میں دلچسپی'));section.append(heading);
      const properties=Array.isArray(report.properties)?report.properties:[];
      if(properties.length){
        const rows=properties.map(row=>{
          const p=content?.gallery?.find(p=>(p.uid||p.id)===row.property_key||p.id===row.property_key);
          const name=el('div',null,'report-property-title');name.append(el('strong',p?word(p.caption)||word(p.alt)||p.id:t('Removed or unavailable listing','حذف شدہ یا غیر دستیاب پراپرٹی')));
          name.append(el('small',(p?.id||row.property_key)+(p?' · '+(window.JSA_PROPERTY_DETAILS?.locationText(p,lang)||word(p.area)):'')));
          return [name,number(row.opens),number(row.likes),number(row.whatsapp_clicks),number(row.call_clicks)];
        });
        section.append(table([t('Property / area','پراپرٹی / علاقہ'),t('Opens','کھولی گئی'),t('Current Likes','موجودہ لائکس'),'WhatsApp',t('Call','کال')],rows));
        section.append(el('p',t('Up to 100 properties, ranked by opens and current Likes. Counts start after this feature is installed; existing traffic cannot be reconstructed.','کھولے جانے اور موجودہ لائکس کے مطابق زیادہ سے زیادہ 100 پراپرٹیز۔ گنتی اس فیچر کے سیٹ اپ کے بعد شروع ہوتی ہے؛ پچھلے وزٹس واپس نہیں بنائے جا سکتے۔'),'report-help'));
      }else section.append(el('p',t('No property activity has been recorded yet.','ابھی پراپرٹیز کی سرگرمی ریکارڈ نہیں ہوئی۔'),'report-empty'));
      const pages=el('details'),daily=el('details');pages.append(el('summary',t('Page views by page','ہر صفحے کے وزٹس')));daily.append(el('summary',t('Daily totals','روزانہ کی گنتی')));
      const pageNames={home:t('Home','ہوم'),gallery:t('Properties','پراپرٹیز'),advertisements:t('Advertisements','اشتہارات'),owner:t('Profile','پروفائل'),contact:t('Contact','رابطہ'),office:t('Office','دفتر')};
      const pageRows=Array.isArray(report.pages)?report.pages:[],dayRows=Array.isArray(report.daily)?report.daily:[];
      pages.append(pageRows.length?table([t('Page','صفحہ'),t('Views','وزٹس')],pageRows.map(p=>[pageNames[p.page]||p.page,number(p.views)])):el('p',t('No page views yet.','ابھی صفحات کے وزٹس نہیں۔')));
      daily.append(dayRows.length?table([t('Date','تاریخ'),t('Sessions','سیشنز'),t('Page views','وزٹس'),t('Searches','تلاش')],dayRows.map(d=>[d.day,number(d.sessions),number(d.page_views),number(d.searches)])):el('p',t('No daily totals yet.','ابھی روزانہ کی گنتی نہیں۔')));
      section.append(pages,daily);body.append(section);
    }
    async function load(){
      if(loading)return;loading=true;refresh.disabled=true;select.disabled=true;status.textContent=t('Loading the private report…','نجی رپورٹ لوڈ ہو رہی ہے…');
      try{
        requireAdmin();const {data,error}=await client.rpc('jsa_engagement_report',{p_days:Number(select.value)});
        if(error||!data||!data.totals)throw error||Error('Unavailable');if(!active())return;draw(data);status.textContent='';
      }catch(_){if(active()){body.replaceChildren();status.textContent=t('Reports could not load. For first setup, run ENGAGEMENT-SETUP.sql in your existing Supabase project, then refresh. Property editing is still available.','رپورٹس لوڈ نہیں ہو سکیں۔ پہلی بار موجودہ Supabase پروجیکٹ میں ENGAGEMENT-SETUP.sql چلائیں، پھر تازہ کریں۔ پراپرٹی کی ترمیم دستیاب ہے۔');}}
      finally{loading=false;if(active()){refresh.disabled=false;select.disabled=false;}}
    }
    refresh.onclick=load;select.onchange=load;load();
  }
  window.JSA_ANALYTICS_ADMIN=Object.freeze({render});
})();
