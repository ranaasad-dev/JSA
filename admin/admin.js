
(()=>{
'use strict';
const $=s=>document.querySelector(s),M=window.JSA_MODEL,cfg=window.JSA_CONFIG;
let client,content=M.normalize(window.SITE_CONTENT),stamp=null,dirty=false,active='overview',allowed=false,busy=0,uiLang='en',query='';
const clone=M.clone,bi=M.bi;
const replacedImages=new Set();
const propertySearchDrafts=new WeakMap();
let recoveryStore=null,recoveryCandidate=null,recoveryTimer=0,recoveryError=false,publishedContent=null;
let sharePreviewView=null;
// Restoring old content must keep references already assigned by this website.
// This changes reference bookkeeping only; each restore keeps its existing review
// and validation flow before anything is published.
function restoreReferenceContent(next){return M.preserveReferenceReservations(next,content,publishedContent);}
const propertyEditor=window.JSA_PROPERTY_EDITOR?.create({
 getContent:()=>content,getPublishedContent:()=>publishedContent,getLanguage:()=>uiLang,changed,onDraftChange:queueRecoverySave,
 showProperties:()=>editorNavigation('properties','open'),beforeNavigate:beforeEditorNavigation,onViewChange:type=>editorNavigation('properties',type),onListChange:editorListNavigation,onBackToList:backToList,onViewClosed:backToList,
 saveDraftNow:saveRecovery,uploadPropertyPhoto,previewUrl,download,message,task,isBusy:()=>busy>0,
 queueRemovedImage:url=>{if(url)replacedImages.add(url);}
});
const posterEditor=window.JSA_POSTER_ADMIN?.create({getContent:()=>content,getLanguage:()=>uiLang,changed,onDraftChange:queueRecoverySave,saveDraftNow:saveRecovery,uploadPropertyPhoto,previewUrl,message,task,isBusy:()=>busy>0,beforeNavigate:beforeEditorNavigation,onViewChange:type=>editorNavigation(active,type),onBackToList:backToList,onViewClosed:backToList});
const categoryEditor=window.JSA_CATEGORY_ADMIN?.create({getContent:()=>content,getLanguage:()=>uiLang,getPropertyDrafts:()=>propertyEditor?.draftContent()||[],changed,onDraftChange:queueRecoverySave,message,beforeNavigate:beforeNavigation,onViewChange:type=>editorNavigation('categories',type),onBackToList:backToList,onViewClosed:backToList});
const draftCount=()=> (propertyEditor?.countDrafts()||0)+(posterEditor?.countDrafts()||0)+(categoryEditor?.countDrafts()||0);
const allDraftMedia=()=>[...(propertyEditor?.draftContent()||[]),...(posterEditor?.draftContent()||[])];
function restoreEditors(item){propertyEditor?.restore(item.properties);posterEditor?.restore(item.posters);categoryEditor?.restore(item.catalogue);}
function resetEditors(){propertyEditor?.reset();posterEditor?.reset();categoryEditor?.reset();}
let controlQuery='';
const controlOpenGroups=new Set(['pages']);
const sections=[['overview','Overview','جائزہ'],['controls','Website controls','ویب سائٹ کنٹرول'],['properties','Properties & gallery','پراپرٹیز اور گیلری'],['advertisements','Advertisements','اشتہارات'],['profile-gallery','Profile albums','پروفائل البمز'],['media','Image library','تصاویر'],['feedback','Reviews & feedback','رائے اور جائزے'],['analytics','Reports','رپورٹس'],['brand','Brand & owner','برانڈ اور مالک'],['home','Homepage','ہوم پیج'],['services','Services & About','خدمات اور تعارف'],['contact','Contact details','رابطے کی تفصیلات'],['office','Our office','ہمارا دفتر'],['whatsapp-button','WhatsApp button','واٹس ایپ بٹن'],['social','Social media','سوشل میڈیا'],['developer','Developer information','ڈویلپر کی معلومات'],['memorial','Memorial & prayer','یادِ رفتگاں'],['categories','Categories','اقسام'],['navigation','Navigation','مینو'],['appearance','Appearance','تھیم'],['announcement','Announcements','اعلانات'],['seo','Link preview & SEO','لنک پیش منظر اور سرچ'],['inquiries','Private enquiry notes','نجی انکوائری نوٹس'],['labels','Website labels','ویب سائٹ کے الفاظ'],['backup','Backup & restore','بیک اَپ']];
/* History contains navigation tokens only. Content and private drafts stay in their
   existing editors; Back never restores an older copy of the website data. */
const navigationViews=new Map(),sectionViews=new Map();
let navigationReady=false,navigationOwner='',navigationPosition=0,navigationEntry=null,navigationApplying=false,navigationRebound=false;
const knownSection=id=>sections.some(section=>section[0]===id);
function editorView(section=active){if(section==='properties')return propertyEditor?.getView()||{};if(['advertisements','profile-gallery'].includes(section))return posterEditor?.getView()||{};if(section==='categories')return categoryEditor?.getView()||{};return {};}
function setEditorView(section,view={}){if(section==='properties')propertyEditor?.setView(view);else if(['advertisements','profile-gallery'].includes(section))posterEditor?.setView({...view,kind:section==='advertisements'?'advertisements':'profile'});else if(section==='categories')categoryEditor?.setView(view);}
function navigationSnapshot(){return {section:active,view:editorView(),query,scroll:window.scrollY,open:[...document.querySelectorAll('#editor details')].map(detail=>detail.open),layer:navigationEntry?.layer||''};}
function routeView(view){const result={editorKey:typeof view.editorKey==='string'?view.editorKey:''};if(typeof view.step==='string')result.step=view.step;if(typeof view.kind==='string')result.kind=view.kind;return result;}
function writeNavigation(replace=true,layer=''){
 if(!replace){navigationPosition++;for(const position of navigationViews.keys())if(position>=navigationPosition)navigationViews.delete(position);}
 const snapshot=navigationSnapshot();snapshot.layer=layer;
 navigationEntry={version:1,owner:navigationOwner,position:navigationPosition,section:active,view:routeView(snapshot.view),layer};
 navigationViews.set(navigationPosition,snapshot);sectionViews.set(active,snapshot);
 history[replace?'replaceState':'pushState']({...history.state,jsaAdminNavigation:navigationEntry},'',location.pathname+location.search+'#'+active);
 updateNavigationControls();
}
function captureNavigation(rewrite=true){if(!navigationReady||navigationApplying)return;const snapshot=navigationSnapshot();navigationViews.set(navigationPosition,snapshot);sectionViews.set(active,snapshot);if(rewrite)writeNavigation(true,navigationEntry?.layer||'');}
function canNavigate(){if(!allowed)return false;if(busy){message(uiLang==='ur'?'موجودہ اپ لوڈ یا کام مکمل ہونے دیں۔ آپ کا ایڈیٹر کھلا رہے گا۔':'Wait for the current upload or operation to finish. Your editor will stay open.',true);return false;}if(document.querySelector('[data-private-note-editor][data-dirty="true"]')){message(uiLang==='ur'?'اس حصے سے جانے سے پہلے نجی نوٹ محفوظ کریں یا Cancel دبائیں۔':'Save the private enquiry note or choose Cancel before leaving this section.',true);return false;}return true;}
function beforeNavigation(){if(!canNavigate())return false;captureNavigation();saveRecovery();return true;}
function reviewPendingRecovery(){
 if(!recoveryCandidate)return false;
 showRecovery();message(uiLang==='ur'?'نیا کام شروع کرنے سے پہلے محفوظ مسودہ بحال کریں، یا اسے ڈاؤن لوڈ کر کے ہٹانے کا انتخاب کریں۔':'Restore your saved draft before starting new work, or download it and choose Discard saved recovery.');
 const box=$('#draft-recovery');if(box){const top=($('.top')?.getBoundingClientRect().height||0)+($('.publish-bar')?.getBoundingClientRect().height||0)+12;box.tabIndex=-1;window.scrollTo({top:Math.max(0,window.scrollY+box.getBoundingClientRect().top-top),behavior:'instant'});box.focus({preventScroll:true});}
 return true;
}
function beforeEditorNavigation(){return !reviewPendingRecovery()&&beforeNavigation();}
function updateNavigationControls(){const back=$('#admin-back'),overview=$('#admin-overview');if(!back||!overview)return;const atRoot=active==='overview'&&!editorView().editorKey&&!navigationEntry?.layer&&navigationPosition===0;back.disabled=!allowed||busy>0||atRoot;overview.disabled=!allowed||busy>0||(active==='overview'&&!navigationEntry?.layer);overview.setAttribute('aria-current',active==='overview'?'page':'false');}
function initializeNavigation(){
 let hash='';try{hash=decodeURIComponent(location.hash.slice(1)).split('/')[0];}catch(_){}const previous=history.state?.jsaAdminNavigation,requested=knownSection(hash)?hash:'overview';
 const reusable=previous?.version===1&&typeof previous.owner==='string'&&Number.isInteger(previous.position)&&previous.position>=0&&knownSection(previous.section)&&previous.section===requested;
 navigationOwner=reusable?previous.owner:crypto.randomUUID();navigationPosition=reusable?previous.position:0;navigationReady=true;active=reusable?requested:'overview';
 setEditorView(active,reusable?previous.view:{});navigationEntry=null;writeNavigation(true);
 if(!reusable&&requested!=='overview'){active=requested;setEditorView(active,{});writeNavigation(false);}
}
function restoreNavigationUI(snapshot){requestAnimationFrame(()=>{[...document.querySelectorAll('#editor details')].forEach((detail,index)=>{if(typeof snapshot?.open?.[index]==='boolean')detail.open=snapshot.open[index];});window.scrollTo({top:Number.isFinite(snapshot?.scroll)?snapshot.scroll:0,behavior:'instant'});});}
function navigateSection(id,{replace=false,view=null}={}){
 if(!knownSection(id)||!beforeNavigation())return false;
 const previous=sectionViews.get(id),next=view||{...(previous?.view||{}),editorKey:''},same=active===id&&!editorView().editorKey&&!next.editorKey;
 if(same&&navigationEntry?.layer){window.JSA_ADMIN_UI?.setLayer('');navigationLayerChanged(null);return true;}
 const replaceLayer=!!navigationEntry?.layer;active=id;query=previous?.query||'';setEditorView(id,next);
 writeNavigation(replace||replaceLayer||same);render();window.JSA_ADMIN_UI?.afterNavigate();return true;
}
function editorNavigation(section,type='open'){
 if(!navigationReady||navigationApplying)return;
 const target=editorView(section),sectionChanged=active!==section;
 if(sectionChanged){active=section;query=sectionViews.get(section)?.query||'';setEditorView(section,{...target,editorKey:''});writeNavigation(false);setEditorView(section,target);}
 const sameEditor=navigationEntry?.section===section&&navigationEntry?.view?.editorKey===target.editorKey;
 const replace=!!navigationEntry?.layer||(type==='open'&&!!navigationEntry?.view?.editorKey)||(sameEditor&&navigationEntry?.view?.step===target.step);
 writeNavigation(replace);render();if(sectionChanged)window.JSA_ADMIN_UI?.afterNavigate();
 positionEditorView(type);
}
function positionEditorView(type='open'){
 const panel=document.querySelector('#editor .property-editor-panel,#editor .catalogue-editor');if(!panel)return;
 /* Use one measured offset. scrollIntoView also applied the document's scroll
    padding to the panel's scroll margin, moving the editor too far on Add. */
 const target=type==='step'?(panel.querySelector('.property-steps')||panel):panel;
 const top=($('.top')?.getBoundingClientRect().height||0)+($('.publish-bar')?.getBoundingClientRect().height||0)+12;
 const y=Math.max(0,window.scrollY+target.getBoundingClientRect().top-top);
 window.scrollTo({top:y,behavior:'instant'});
 const focus=type==='step'?panel.querySelector('.property-steps [aria-pressed=true]'):panel;
 if(focus){if(focus===panel)panel.tabIndex=-1;focus.focus({preventScroll:true});}
}
function editorListNavigation(){
 if(!navigationReady||navigationApplying)return;
 writeNavigation(false);render();
 const panel=document.querySelector('#editor .property-list-panel');
 if(panel){const top=($('.top')?.getBoundingClientRect().height||0)+($('.publish-bar')?.getBoundingClientRect().height||0)+12;window.scrollTo({top:Math.max(0,window.scrollY+panel.getBoundingClientRect().top-top),behavior:'instant'});}
}
function syncEditorActions(){
 const bar=$('.publish-bar'),actions=bar?.querySelector(':scope > .actions');if(!actions)return;
 let save=$('#quick-save-draft'),apply=$('#quick-apply-draft'),more=$('#editor-more-actions');
 if(!save){
  save=button('',()=>$('#editor [data-save-draft]')?.click());save.id='quick-save-draft';save.dataset.editorAction='save';
  apply=button('',()=>$('#editor [data-apply-draft]')?.click());apply.id='quick-apply-draft';apply.dataset.editorAction='apply';
  more=node('details','','editor-more-actions');more.id='editor-more-actions';const summary=node('summary');summary.append(node('span','⋯','editor-more-icon'));more.append(summary,node('div','','editor-more-menu'));
  more.addEventListener('keydown',event=>{if(event.key==='Escape'&&more.open){event.preventDefault();event.stopPropagation();more.open=false;summary.focus({preventScroll:true});}});
  document.addEventListener('pointerdown',event=>{if(more.open&&!more.contains(event.target))more.open=false;});
  actions.prepend(save,apply);actions.append(more);
 }
 const sourceSave=$('#editor [data-save-draft]'),sourceApply=$('#editor [data-apply-draft]');
 const editing=!!(editorView().editorKey&&sourceSave&&sourceApply);
 bar.dataset.editing=String(editing);save.hidden=apply.hidden=more.hidden=!editing;more.open=false;
 save.textContent=uiLang==='ur'?'مسودہ محفوظ':'Save draft';apply.textContent=uiLang==='ur'?'شامل کریں':'Apply';
 save.title=uiLang==='ur'?'اسی ڈیوائس پر مسودہ محفوظ کریں؛ ابھی شائع نہیں ہوگا':'Save this draft on this device; it is not published';apply.title=sourceApply?.textContent||'';
 more.querySelector('summary').setAttribute('aria-label',uiLang==='ur'?'مزید کام: دوبارہ لوڈ اور بیک اپ':'More actions: Reload and Backup');
 const reload=$('#reload'),backup=$('#export');
 if(editing)more.querySelector('.editor-more-menu').append(reload,backup);
 else {actions.insertBefore(reload,$('#publish'));actions.insertBefore(backup,$('#publish'));}
 save.disabled=busy>0||!!recoveryCandidate||!sourceSave;apply.disabled=busy>0||!!recoveryCandidate||!sourceApply||sourceApply.disabled;
}
function backToList(){
 if(!beforeNavigation())return;
 for(let position=navigationPosition-1;position>=0;position--){const previous=navigationViews.get(position);if(previous?.section===active&&!previous.view.editorKey&&!previous.layer){history.go(position-navigationPosition);return;}if(previous&&previous.section!==active)break;}
 navigateSection(active,{replace:true,view:{...editorView(),editorKey:''}});
}
function adminBack(){
 if(navigationEntry?.layer){window.JSA_ADMIN_UI?.setLayer('');navigationLayerChanged(null);return;}
 if(!beforeNavigation())return;
 if(navigationPosition>0){history.back();return;}
 if(editorView().editorKey){backToList();return;}
 if(active!=='overview')navigateSection('overview',{replace:true});
}
function navigationLayerChanged(layer){
 if(!allowed||!navigationReady||navigationApplying)return;
 if(layer){captureNavigation();writeNavigation(!!navigationEntry?.layer,layer);}
 else if(navigationEntry?.layer){if(navigationPosition>0)history.back();else writeNavigation(true);}
}
window.addEventListener('popstate',event=>{
 if(!allowed||!navigationReady)return;
 const target=event.state?.jsaAdminNavigation;
 if(navigationRebound){navigationRebound=false;window.JSA_ADMIN_UI?.setLayer(navigationEntry?.layer||'');updateNavigationControls();return;}
 if(!target||target.owner!==navigationOwner||!knownSection(target.section)||!Number.isInteger(target.position)){if(canNavigate()){initializeNavigation();render();window.JSA_ADMIN_UI?.afterNavigate();}return;}
 const currentView=routeView(editorView()),sameView=target.section===active&&JSON.stringify(target.view)===JSON.stringify(currentView);
 if(!sameView&&!canNavigate()){const delta=navigationPosition-target.position;if(delta){navigationRebound=true;history.go(delta);}return;}
 captureNavigation(false);saveRecovery();const snapshot=navigationViews.get(target.position)||{section:target.section,view:target.view,query:'',scroll:0};
 navigationApplying=true;navigationPosition=target.position;navigationEntry=target;
 if(!sameView){active=target.section;query=snapshot.query||'';setEditorView(active,snapshot.view);render();window.JSA_ADMIN_UI?.afterNavigate();restoreNavigationUI(snapshot);}
 window.JSA_ADMIN_UI?.setLayer(target.layer||'');navigationApplying=false;writeNavigation(true,target.layer||'');
});
const names={days:'Office days / دفتر کے دن',opening:'Opening time / کھلنے کا وقت',closing:'Closing time / بند ہونے کا وقت',showClock:'Show Pakistan clock / پاکستان کا وقت دکھائیں',category:'Category / قسم',status:'Status / حیثیت',services:'Services / خدمات',sizes:'Plot sizes / پلاٹ سائز',steps:'Enquiry steps / رابطے کے مراحل',faq:'Questions & answers / سوال جواب',brand:'Business name / کاروبار کا نام',owner:'Owner name / مالک',headline:'Main headline / مرکزی عنوان',intro:'Introduction / تعارف',slogan:'Slogan / نعرہ',ownerBio:'Owner biography / مالک کا تعارف',logo:'Business logo / لوگو',portrait:'Owner picture / مالک کی تصویر',heroImage:'Homepage banner / ہوم بینر',poster:'Business poster / پوسٹر',about:'About us / ہمارے بارے میں',installment:'Instalment heading / قسطوں کا عنوان',installmentNote:'Instalment information / قسطوں کی معلومات',officeHours:'Office hours / دفتر کے اوقات',address:'Office address / پتہ',phone:'Display phone / فون نمبر',call:'Call link (tel:+923...)',whatsapp:'WhatsApp link (https://wa.me/923...)',directions:'Google Maps link',email:'Email',tiktok:'TikTok link',caption:'Title / عنوان',alt:'Image description / تصویر کی وضاحت',size:'Size / رقبہ',area:'Location / علاقہ',demand:'Confirmed demand / تصدیق شدہ قیمت',type:'Property type / پراپرٹی کی قسم',id:'Reference / حوالہ نمبر',updated:'Last updated / آخری اپ ڈیٹ',title:'Title / عنوان',text:'Description / تفصیل',name:'Name / نام',url:'Link / لنک',visible:'Show in menu / مینو میں دکھائیں',shape:'Button shape / شکل',position:'Position / جگہ',color:'Button colour / رنگ',profileDetails:'Profile details / پروفائل تفصیلات',menuLayout:'Menu layout / مینو انداز',value:'Detail / تفصیل',platform:'Platform / پلیٹ فارم',fontSize:'Website font size / فونٹ سائز',headingStyle:'Heading style / سرخی کا انداز',palette:'Theme preset / تھیم',headline:'Headline / سرخی',speed:'Scroll duration seconds / دورانیہ (سیکنڈ)',enabled:'Show announcement / اعلان دکھائیں',brandColor:'Brand colour / برانڈ رنگ',font:'English font / انگریزی فونٹ',role:'Role / عہدہ',education:'Education / تعلیم',defaultTheme:'Default theme / ابتدائی تھیم',defaultLanguage:'Default language / ابتدائی زبان',accent:'Accent colour / رنگ',description:'Description / تفصیل',shareImage:'Social sharing picture',image:'Picture / تصویر',icon:'Icon / آئیکن',src:'File link / فائل لنک'};
function node(tag,text='',cls=''){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(label,fn,cls=''){const b=node('button',label,cls);b.type='button';b.onclick=fn;return b}
function message(t,error=false){const e=$('#message');e.textContent=t;e.className=error?'error':'';e.hidden=false;clearTimeout(message.timer);if(error){const close=button('×',()=>e.hidden=true);close.setAttribute('aria-label','Dismiss message / پیغام بند کریں');e.append(close)}else message.timer=setTimeout(()=>e.hidden=true,6500)}
function refreshChangeLabel(){$('#change-state').textContent=dirty?(uiLang==='ur'?'تبدیلیاں ابھی شائع نہیں ہوئیں':'Unpublished changes'):(uiLang==='ur'?'تبدیلیاں محفوظ ہیں':'All changes saved');}
function changed(){dirty=true;$('#change-state').dataset.state='dirty';refreshChangeLabel();queueRecoverySave();}
function markClean(){dirty=false;$('#change-state').dataset.state='saved';refreshChangeLabel();$('#save-state').textContent=stamp?'Saved: '+new Date(stamp).toLocaleString():'Not published yet';}
function syncRecoveryLock(){
 const pending=!!recoveryCandidate,editor=$('#editor');if(editor){editor.inert=pending;editor.dataset.recoveryPending=String(pending);}
 $('#publish').disabled=busy>0||pending;$('#reload').disabled=busy>0;
 document.querySelectorAll('[data-apply-draft],[data-save-draft],#quick-save-draft,#quick-apply-draft').forEach(item=>item.disabled=busy>0||pending);
 const blocked=pending||busy>0,reason=pending?(uiLang==='ur'?'نیا کام شروع کرنے سے پہلے محفوظ مسودے کا جائزہ لیں۔':'Review your saved draft before starting new work.'):(uiLang==='ur'?'موجودہ اپ لوڈ یا کام جاری ہے۔ مکمل ہونے پر پراپرٹی شامل کرنے کا بٹن دوبارہ کھل جائے گا۔':'An upload or operation is in progress. Add property will be available when it finishes.');
 const status=$('#editor-action-status'),text=$('#editor-action-reason'),review=$('#review-saved-draft');
 if(status)status.hidden=!blocked;
 if(text)text.textContent=blocked?reason:'';
 if(review){review.hidden=!pending;review.disabled=busy>0;review.textContent=uiLang==='ur'?'محفوظ مسودہ دیکھیں':'Review saved draft';review.onclick=reviewPendingRecovery;}
 document.querySelectorAll('[data-add-property]').forEach(item=>{item.disabled=blocked;item.setAttribute('aria-disabled',String(blocked));if(blocked){item.title=reason;item.setAttribute('aria-describedby','editor-action-reason');}else{item.removeAttribute('title');item.removeAttribute('aria-describedby');}});
}
function progress(delta){busy+=delta;syncRecoveryLock();updateNavigationControls();}
async function task(fn){progress(1);try{return await fn()}catch(e){message(e.message||'Please try again.',true)}finally{progress(-1)}}
function requireAdmin(){if(!allowed)throw Error('Please sign in as Main Admin.');}
function previewUrl(url){return /^https?:/.test(url)?url:'../'+url;}
function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function saveDraftBackup(){const saved=recoveryCandidate||{version:1,scope:cfg.url,userId:cfg.adminId,savedAt:new Date().toISOString(),baseStamp:stamp,dirty,content,properties:propertyEditor?.snapshot(),posters:posterEditor?.snapshot(),catalogue:categoryEditor?.snapshot(),replacedImages:[...replacedImages]};download('JSA-local-drafts-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(saved,null,2));}
function saveBackup(){download('JSA-content-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({version:1,content},null,2))}
function queueRecoverySave(){if(!allowed)return;clearTimeout(recoveryTimer);recoveryTimer=setTimeout(saveRecovery,450);updateDraftStatus();}
function updateDraftStatus(){const e=$('#draft-state');if(!e)return;const count=draftCount();e.textContent=recoveryCandidate?(uiLang==='ur'?'پرانے مسودے کا انتخاب کریں':'Review the saved draft below'):recoveryError?(uiLang==='ur'?'مقامی بیک اپ محفوظ نہیں ہوا':'Local recovery is not saved'):count?(uiLang==='ur'?count+' مقامی مسودے · پبلک نہیں':count+' local drafts · not public'):(uiLang==='ur'?'مسودے اسی ڈیوائس پر محفوظ ہوتے ہیں':'Draft recovery stays on this device');e.dataset.error=String(recoveryError);}
function saveRecovery(){
 clearTimeout(recoveryTimer);if(!allowed||!recoveryStore)return false;if(recoveryCandidate){updateDraftStatus();return false;}
 try{const properties=propertyEditor?.snapshot()||{version:1,drafts:[]},posters=posterEditor?.snapshot()||{version:1,drafts:[]},catalogue=categoryEditor?.snapshot()||null;if(!dirty&&!draftCount())recoveryStore.clear();else recoveryStore.write({baseStamp:stamp,dirty,content,properties,posters,catalogue,replacedImages:[...replacedImages]});recoveryError=false;updateDraftStatus();return true}catch(error){recoveryError=true;updateDraftStatus();message('Local draft recovery could not be saved. Keep this page open and use Backup & restore → Download local drafts. / مقامی مسودہ محفوظ نہیں ہوا۔ صفحہ کھلا رکھیں اور بیک اپ میں مقامی مسودے ڈاؤن لوڈ کریں۔',true);return false}
}
function showRecovery(){
 syncRecoveryLock();const box=$('#draft-recovery');if(!box)return;box.replaceChildren();box.hidden=!recoveryCandidate;if(!recoveryCandidate)return;
 const item=recoveryCandidate,stale=item.baseStamp!==stamp;box.append(node('h2',uiLang==='ur'?'محفوظ مقامی مسودہ ملا ہے':'A saved draft is available'));
 box.append(node('p',stale?(uiLang==='ur'?'مسودے کے بعد ویب سائٹ اپ ڈیٹ ہوئی ہے۔ پرانی ویب سائٹ سیٹنگز خود بحال نہیں ہوں گی۔ مسودہ ڈاؤن لوڈ کریں یا صرف انفرادی مسودے واپس لائیں۔':'The website changed after this draft. Old website settings will not replace the newer version. Download the draft or recover only its individual listing and poster drafts.'):(uiLang==='ur'?'بحال کرنے سے پہلے محفوظ وقت دیکھیں۔ یہ مسودہ ابھی پبلک نہیں ہے۔':'Review the saved time before restoring. This draft is not public.')));
 const properties=item.properties?.drafts?.length||0,posters=item.posters?.drafts?.length||0;
 box.append(node('p',uiLang==='ur'?`${properties} پراپرٹی مسودے · ${posters} پوسٹر مسودے۔ ترمیم شروع کرنے سے پہلے نیچے محفوظ کام کے بارے میں انتخاب کریں۔`:`${properties} property drafts · ${posters} poster drafts. Choose how to handle this saved work before editing.`, 'draft-recovery-summary'));
 box.append(node('small',new Date(item.savedAt).toLocaleString()));const actions=node('div','','actions');
 if(!stale)actions.append(button(uiLang==='ur'?'مسودہ بحال کریں':'Restore draft',()=>{try{content=restoreReferenceContent(clone(item.content));restoreEditors(item);replacedImages.clear();for(const url of item.replacedImages||[])if(typeof url==='string')replacedImages.add(url);dirty=!!item.dirty;recoveryCandidate=null;if(dirty)changed();else markClean();render();showRecovery();saveRecovery();message('Draft restored. Review before publishing. / مسودہ بحال ہے؛ شائع کرنے سے پہلے جائزہ لیں۔')}catch(error){message(error.message,true)}},'primary'));
 else if(item.properties?.drafts?.length||item.posters?.drafts?.length||item.catalogue)actions.append(button(uiLang==='ur'?'صرف انفرادی مسودے بحال کریں':'Recover individual drafts only',()=>{restoreEditors(item);content.propertySettings.nextReference=Math.max(content.propertySettings.nextReference||1,item.content.propertySettings?.nextReference||1);recoveryCandidate=null;changed();navigateSection('properties',{view:propertyEditor?.getView()||{}});showRecovery();saveRecovery();},'primary'));
 actions.append(button(uiLang==='ur'?'مسودہ ڈاؤن لوڈ کریں':'Download draft',()=>download('JSA-local-draft-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(item,null,2))));
 actions.append(button(uiLang==='ur'?'اس محفوظ مسودے کو ہٹائیں':'Discard saved recovery',()=>{if(!confirm('Discard this saved recovery? Current published content is kept. / محفوظ مسودہ ہٹا دیں؟ شائع شدہ مواد برقرار رہے گا۔'))return;recoveryCandidate=null;try{recoveryStore.clear()}catch(error){message(error.message,true)}showRecovery();saveRecovery();}));box.append(actions);updateDraftStatus();
}
function field(parent,obj,key,path=[],options={}){
 const value=obj[key],label=names[key]||(typeof key==='number'?'Item '+(key+1):String(key).replace(/([A-Z])/g,' $1')),full=[...path,key];
 if(value&&typeof value==='object'&&!Array.isArray(value)&&('en'in value||'ur'in value)){
  const box=node('div','','grid');for(const l of ['en','ur']){const wrap=node('label',label+' · '+(l==='en'?'English':'اردو'));const input=node((value[l]||'').length>90?'textarea':'input');input.value=value[l]||'';input.lang=l;input.dir=l==='ur'?'rtl':'ltr';input.oninput=()=>{value[l]=input.value;if(path[0]==='gallery')obj.updated=new Date().toISOString().slice(0,10);changed()};wrap.append(input);box.append(wrap)}parent.append(box);return;
 }
 if(Array.isArray(value)){renderArray(parent,obj,key,path);return;}
 if(value&&typeof value==='object'){const box=node('details');box.append(node('summary',label));for(const k of Object.keys(value))field(box,value,k,full);parent.append(box);return;}
 const wrap=node('label',key==='enabled'&&path.includes('schedule')?'Show office hours / دفتر کے اوقات دکھائیں':label);let input;
 const choices=options.choices||(key==='palette'?['custom',...(window.JSA_THEME?.presets||[]).map(preset=>preset.id)]:null)||(key==='shape'&&path[0]==='whatsappButton'?['pill','round','square']:key==='position'&&path[0]==='whatsappButton'?['left','right']:key==='icon'&&path[0]==='whatsappButton'?['whatsapp','phone','text']:key==='menuLayout'?['horizontal','vertical','menu']:key==='platform'&&path.includes('socialLinks')?['tiktok','facebook','instagram','youtube','linkedin','x']:key==='headingStyle'?['bold','elegant']:key==='font'?['classic','modern']:key==='defaultTheme'?['light','dark']:key==='defaultLanguage'?['en','ur']:key==='icon'&&path[0]==='services'?['plot','commercial','shop','house','field','key']:null);
 if(choices){input=node('select');for(const v of choices){const o=node('option',typeof v==='string'?v:v.label);o.value=typeof v==='string'?v:v.value;input.append(o)}input.value=value||'';}
 else{input=node('input');input.type=typeof value==='boolean'?'checkbox':(key==='speed'||key==='fontSize')?'number':(key==='opening'||key==='closing')&&path.includes('schedule')?'time':key==='updated'?'date':(key==='accent'||key==='brandColor'||key==='color')?'color':'text';input.value=value??'';input.checked=!!value;}
 if(key==='speed'){input.min=5;input.max=120;}if(key==='fontSize'){input.min=14;input.max=22;}
 input.oninput=()=>{obj[key]=typeof value==='boolean'?input.checked:(key==='speed'||key==='fontSize')?Number(input.value):input.value;
 if(key==='palette'){window.JSA_THEME?.setPreset(content.appearance,obj[key]);changed();render();return;}
 if((key==='brandColor'||key==='accent')&&path[0]==='appearance')content.appearance.palette='custom';if(path[0]==='gallery'&&key!=='updated')obj.updated=new Date().toISOString().slice(0,10);changed();options.onChange?.()};if(path[0]==='appearance')input.dataset.appearanceSetting=key;wrap.append(input);parent.append(wrap);
 const image=['logo','portrait','poster','heroImage','shareImage','image'].includes(key)||(key==='icon'&&path[0]==='remembrance');
 if(image){const im=node('img','','image-preview');im.loading='lazy';im.decoding='async';im.src=previewUrl(value);im.alt=label;im.hidden=!value;parent.append(im);const upload=node('input');upload.type='file';upload.accept='image/jpeg,image/png,image/webp';upload.setAttribute('aria-label','Upload '+label);upload.onchange=()=>task(async()=>{const f=upload.files[0];if(!f)return;upload.disabled=true;try{const previous=obj[key];const url=await uploadImage(f,window.JSA_MEDIA.presetForPath(full));obj[key]=url;if(previous&&previous!==url)replacedImages.add(previous);input.value=url;im.src=url;im.hidden=false;changed();message('Image uploaded. Publish changes to show it on the website.')}finally{upload.disabled=false;upload.value=''}});parent.append(upload);}
}
function arrayTemplate(key){return {photos:{image:'',alt:bi('Office photograph','دفتر کی تصویر')},profileDetails:{title:bi('Contact detail','رابطہ تفصیل'),value:bi()},socialLinks:{platform:'facebook',url:'https://',visible:true},services:{title:bi('New service','نئی خدمت'),text:bi(),icon:'house'},sizes:bi('5 Marla','5 مرلہ'),steps:bi('New step','نیا مرحلہ'),faq:{q:bi('Question','سوال'),a:bi()},categories:{id:'category-'+Date.now().toString(36),name:bi('New category','نئی قسم')},navigation:{id:'link-'+Date.now().toString(36),label:bi('New link','نیا لنک'),url:'contact.html',visible:true},tracks:{name:bi('Recitation','تلاوت'),src:'assets/audio/'}}[key]||bi();}
function renderArray(parent,obj,key,path=[]){const list=obj[key],wrap=node('div');wrap.append(node('h3',names[key]||key));const fixed=key==='counters';list.forEach((item,i)=>{const box=node('div','','collection-item');const head=node('div','','item-head');head.append(node('strong',(item.title?.en||item.name?.en||item.en||key)+' · '+(i+1)));if(!fixed){const actions=node('div','','actions');actions.append(button('↑',()=>{if(i){[list[i-1],list[i]]=[list[i],list[i-1]];changed();render()}}),button('↓',()=>{if(i<list.length-1){[list[i+1],list[i]]=[list[i],list[i+1]];changed();render()}}),button('Remove',()=>{if(key==='categories'&&content.gallery.some(p=>p.category===item.id)){message('Change properties to another category before removing this category.',true);return}if(confirm('Remove this item? Publish changes to apply.')){list.splice(i,1);changed();render()}},'danger'));head.append(actions)}box.append(head);if(item&&typeof item==='object'&&('en'in item||'ur'in item)){field(box,list,i,[...path,key]);}else if(item&&typeof item==='object'){for(const k of Object.keys(item))field(box,item,k,[...path,key]);}wrap.append(box)});if(!fixed)wrap.append(button('+ Add item',()=>{list.push(clone(arrayTemplate(key)));changed();render()}));parent.append(wrap)}
function card(title){const c=node('div','','card');if(title)c.append(node('h2',title));$('#editor').append(c);return c;}
function fieldsCard(title,keys,obj=content,path=[]){const c=card(title);keys.forEach(k=>field(c,obj,k,path));return c;}
function renderNav(){
 if(window.JSA_ADMIN_UI){window.JSA_ADMIN_UI.renderNav(sections,uiLang,active,id=>navigateSection(id));return;}
 const nav=$('#sections');nav.replaceChildren();for(const [id,en,ur]of sections)nav.append(button(uiLang==='en'?en:ur,()=>navigateSection(id),active===id?'active':''));$('#admin-language').textContent=uiLang==='en'?'اردو':'English';
}
function render(){sharePreviewView?.();sharePreviewView=null;propertyEditor?.disposeView();renderNav();$('#section-title').textContent=sections.find(s=>s[0]===active)[uiLang==='en'?1:2];const ed=$('#editor');ed.replaceChildren();
 if(active==='overview'){
  const stats=node('div','','stats');for(const [count,label]of [[content.gallery.length,'Properties / پراپرٹیز'],[content.gallery.filter(p=>p.status==='available').length,'Available / دستیاب'],[content.gallery.filter(p=>p.status==='sold').length,'Sold / فروخت شدہ']]){const s=node('div','','stat');s.append(node('span',label),node('strong',String(count)));stats.append(s)}ed.append(stats);
  const c=card('Your next update');c.append(node('p','Properties & gallery mein Add property dabayein, pictures upload karein aur Publish changes se website par dikhayein. Text ke English aur Urdu fields alag hain.'));const add=button('+ Add your first / next property',addProperty,'primary');add.dataset.addProperty='true';c.append(add);
  const visibility=card('Website controls / ویب سائٹ کنٹرول');visibility.append(node('p','Choose which pages and features visitors can use. Switches keep your existing content; Publish changes applies your choices. / صفحات اور فیچرز کو اپنی مرضی سے آن یا آف کریں، پھر Publish changes دبائیں۔'),button('Manage page & feature switches / کنٹرول کھولیں',()=>navigateSection('controls')));
  const h=card(uiLang==='ur'?'رائے اور کارکردگی':'Feedback & performance');h.append(button(uiLang==='ur'?'رپورٹس دیکھیں':'View reports',()=>navigateSection('analytics')),button(uiLang==='ur'?'رائے کا جائزہ لیں':'Review visitor feedback',()=>navigateSection('feedback')));
  const note=node('div','Property drafts stay private on this device. Apply a completed property, then Publish changes to update your website.','help');ed.append(note);
 }else if(active==='controls')renderWebsiteControls();
 else if(active==='properties')renderProperties();
 else if(active==='advertisements')posterEditor?.mount(ed,'advertisements');
 else if(active==='profile-gallery')posterEditor?.mount(ed,'profile');
 else if(active==='media')renderMedia();
 else if(active==='feedback'){if(window.JSA_FEEDBACK_ADMIN)window.JSA_FEEDBACK_ADMIN.render({container:ed,client,content,lang:uiLang,requireAdmin,message,task});else ed.append(node('p','Reviews tools did not load. Please refresh. / رائے کے ٹول لوڈ نہیں ہوئے، دوبارہ کھولیں۔'));}
 else if(active==='analytics'){if(window.JSA_ANALYTICS_ADMIN)window.JSA_ANALYTICS_ADMIN.render({container:ed,client,content,requireAdmin,message,task,lang:uiLang});else ed.append(node('p','Reports tools did not load. Please refresh. / رپورٹ ٹول لوڈ نہیں ہوئے، دوبارہ کھولیں۔'));}
 else if(active==='brand'){ed.append(node('div','Upload the business logo once and Publish changes. The public pages, admin login, dashboard and browser tab use the same published logo. Unsaved previews below do not change the live logo. / لوگو ایک بار اپ لوڈ کر کے Publish کریں؛ یہی لوگو پبلک اور ایڈمن دونوں جگہ ہوگا۔','help'));fieldsCard('Business & owner',['brand','owner','ownerBio','profileDetails','logo','portrait','poster']);}
 else if(active==='home')fieldsCard('Homepage',['headline','intro','slogan','heroImage','installment','installmentNote','sizes','steps']);
 else if(active==='services')fieldsCard('About & services',['about','services','faq']);
 else if(active==='contact')fieldsCard('Contact & office',['phone','call','whatsapp','email','address','officeHours','directions','tiktok']);
 else if(active==='office'){ed.append(node('div','Edit office text and photos here. Address, phone, WhatsApp and map are shared with Contact details. Upload each photo, then Publish changes. Removing a photo from this list does not delete its file; review Image library for cleanup.','help'));fieldsCard('Office page / ہمارا دفتر',['title','intro','photos'],content.office,['office']);ed.append(node('div','Enable office hours only after setting opening and closing times. Days can be written in English and Urdu. Website controls manages the public hours section; the clock switch is shared with it.','help'));fieldsCard('Existing office hours & clock / موجودہ اوقات',['enabled','days','opening','closing','showClock'],content.office.schedule,['office','schedule']);renderWeeklyHours();}
 else if(active==='whatsapp-button'){ed.append(node('div','Show or hide WhatsApp on both desktop and mobile. On mobile, Call stays bottom-left and WhatsApp floats above the bottom-right area in both languages. The position setting below applies to desktop. This Show switch is shared with Website controls; the main WhatsApp switch there also controls all WhatsApp links. / موبائل پر کال بائیں اور واٹس ایپ دائیں اوپر رہیں گے؛ زبان بدلنے سے جگہ نہیں بدلے گی۔','help'));fieldsCard('Floating WhatsApp button',Object.keys(content.whatsappButton),content.whatsappButton,['whatsappButton']);}
 else if(active==='social'){ed.append(node('div','Add a platform, enter its full HTTPS link and publish. Remove or hide accounts you do not want to show.','help'));fieldsCard('Social media',['socialLinks']);}
 else if(active==='developer'){ed.append(node('div','AJTech card in the JSA popup is edited below. The separate ajtech-connect website is managed separately. Publish changes to update JSA.','help'));fieldsCard('AJTech digital card',Object.keys(content.developer.card),content.developer.card,['developer','card']);}
 else if(active==='memorial'){
  ed.append(node('div','Counter order is fixed so existing totals keep their meaning. Editing text does not reset Firebase counts. Audio files remain on GitHub; enter their existing file paths or HTTPS URLs.','help'));
  fieldsCard('Memorial & prayer',['memorial']);fieldsCard('Memorial content',Object.keys(content.remembrance),content.remembrance,['remembrance']);
 }else if(active==='categories'){if(categoryEditor)categoryEditor.mount(ed);else fieldsCard('Gallery categories',['categories']);}
 else if(active==='navigation'){ed.append(node('div','Reorder, rename or hide menu links here. Website controls also hides links to disabled pages and controls the memorial button. / بند صفحات اور یادِ رفتگاں کے بٹن کے لیے Website controls استعمال کریں۔','help'));fieldsCard('Navigation links',['navigation']);}
 else if(active==='appearance')renderAppearance();
 else if(active==='announcement'){ed.append(node('div','Set English and Urdu headline and message. The Show switch is shared with Website controls. Duration is in seconds: a smaller number moves faster.','help'));fieldsCard('Moving announcements',Object.keys(content.announcement),content.announcement,['announcement']);}
 else if(active==='seo'){
  if(window.JSA_SHARE_PREVIEW_ADMIN)sharePreviewView=window.JSA_SHARE_PREVIEW_ADMIN.render({container:ed,getContent:()=>content,getPublishedContent:()=>publishedContent,getLanguage:()=>uiLang,changed,uploadShareImage,queueRemovedImage:url=>replacedImages.add(url),message,task,isBusy:()=>busy>0});
  else ed.append(node('p','Link preview tools did not load. Refresh this page. / لنک پیش منظر کے ٹول لوڈ نہیں ہوئے۔ صفحہ دوبارہ کھولیں۔'));
 }
 else if(active==='labels'){
  const search=node('input','','search');search.placeholder='Search label / عنوان تلاش کریں';search.value=query;search.oninput=()=>{query=search.value;renderLabels()};const bar=node('div','','sticky-search');bar.append(search);ed.append(bar,node('div','','label-fields'));renderLabels();
 }else if(active==='inquiries')renderInquiries();else if(active==='backup')renderBackup();
 ed.dataset.editorActive=editorView().editorKey?'true':'false';syncEditorActions();showRecovery();window.JSA_ADMIN_UI?.afterRender();updateDraftStatus();updateNavigationControls();refreshChangeLabel();
}
function renderAppearance(){
 const T=window.JSA_THEME,ed=$('#editor'),appearance=content.appearance;
 if(!T){ed.append(node('div','Colour themes did not load. Refresh this page and try again. / رنگ لوڈ نہیں ہوئے، صفحہ دوبارہ کھولیں۔','help'));return;}
 const tr=value=>value?.[uiLang]||value?.en||'';
 const words=uiLang==='ur'?{
  title:'پبلک ویب سائٹ کے رنگ',intro:'ویب سائٹ کے رنگ منتخب کریں، پھر Publish changes دبائیں۔ رنگوں کا یہ انتخاب صرف ایڈمن کنٹرول کرتا ہے۔',
  custom:'اپنے رنگ',customHelp:'اپنی پسند کے مرکزی اور نمایاں رنگ منتخب کریں۔',brand:'مرکزی رنگ',accent:'نمایاں رنگ',selected:'منتخب تھیم: ',
  preview:'لائٹ اور ڈارک پیش منظر',light:'لائٹ',dark:'ڈارک',default:'ابتدائی موڈ',example:'رنگوں کا نمونہ',property:'پراپرٹی کی تفصیلات',sample:'متن، کارڈ اور رابطے کے بٹن اسی رنگ میں نظر آئیں گے۔',action:'رابطہ کریں',
  settings:'موڈ، زبان اور لے آؤٹ',visitorMode:'ڈارک / لائٹ بٹن آن ہے۔ زائرین آپ کے منتخب رنگوں میں لائٹ یا ڈارک موڈ بدل سکتے ہیں۔ صرف اپنا ابتدائی موڈ دکھانے کے لیے Website controls میں یہ بٹن آف کریں۔',
  lockedMode:'ڈارک / لائٹ بٹن آف ہے۔ زائرین کو نیچے منتخب کیا گیا ابتدائی موڈ دکھایا جائے گا۔',language:'زبان کا بٹن آن ہو تو پہلے سے منتخب زبان محفوظ رہتی ہے؛ آف ہو تو ابتدائی زبان استعمال ہوتی ہے۔'
 }:{
  title:'Public website colours',intro:'Choose the website colours, then Publish changes. Only the admin selects this colour palette.',
  custom:'Custom colours',customHelp:'Choose your own main and accent colours.',brand:'Main colour',accent:'Accent colour',selected:'Selected theme: ',
  preview:'Light and dark preview',light:'Light',dark:'Dark',default:'Default mode',example:'Colour example',property:'Property details',sample:'Text, cards and contact buttons use the selected colours.',action:'Get in touch',
  settings:'Mode, language & layout',visitorMode:'The Dark / light button is on. Visitors can switch modes within your selected colours. To keep everyone on your default mode, turn that button off in Website controls.',
  lockedMode:'The Dark / light button is off. Visitors use the default mode selected below.',language:'When the language button is on, returning visitors keep their chosen language. When it is off, the default language applies.'
 };
 ed.append(node('div',words.intro,'help'));
 const choicesCard=card(words.title),group=node('fieldset','','theme-presets'),legend=node('legend',words.title,'sr-only');
 group.id='public-palette-options';group.append(legend);
 const options=[...T.presets,{id:'custom',label:{en:'Custom colours',ur:'اپنے رنگ'},brandColor:appearance.brandColor,accent:appearance.accent}],choiceViews=[];
 for(const preset of options){
  const label=node('label','','theme-choice'),input=node('input','','theme-choice-input'),face=node('span','','theme-choice-face');
  input.type='radio';input.name='public-palette';input.id='public-palette-'+preset.id;input.value=preset.id;input.checked=appearance.palette===preset.id;
  const swatches=node('span','','theme-swatches');swatches.setAttribute('aria-hidden','true');
  for(const color of [preset.brandColor,preset.accent]){const swatch=node('span');swatch.style.backgroundColor=color;swatches.append(swatch);}
  const name=node('strong',tr(preset.label)),check=node('span','✓','theme-choice-check');check.setAttribute('aria-hidden','true');
  face.append(swatches,name,check);label.append(input,face);group.append(label);choiceViews.push({preset,input,swatches});
  input.addEventListener('change',()=>{if(!input.checked)return;T.setPreset(appearance,preset.id);changed();refresh();});
 }
 choicesCard.append(group);
 const status=node('p','','theme-selection-status');status.id='public-palette-status';status.setAttribute('role','status');choicesCard.append(status);
 const custom=node('div','','theme-custom-colours');custom.id='public-custom-colours';
 custom.append(node('p',words.customHelp));
 const customGrid=node('div','','theme-colour-fields'),colourInputs={};
 for(const [key,title]of [['brandColor',words.brand],['accent',words.accent]]){
  const label=node('label',title),input=node('input'),value=node('output','','theme-colour-value');
  input.type='color';input.id='public-colour-'+key;input.dataset.appearanceSetting=key;input.value=appearance[key];value.htmlFor=input.id;value.textContent=appearance[key].toUpperCase();
  const row=node('span','','theme-colour-row');row.append(input,value);label.append(row);customGrid.append(label);colourInputs[key]={input,value};
  input.addEventListener('input',()=>{appearance.palette='custom';appearance[key]=input.value;changed();refresh();});
 }
 custom.append(customGrid);choicesCard.append(custom);
 const previews=card(words.preview),previewGrid=node('div','','theme-preview-grid'),previewViews=[];
 for(const mode of ['light','dark']){
  const preview=node('article','','theme-preview');preview.dataset.previewMode=mode;preview.setAttribute('aria-label',words[mode]+' — '+words.example);
  const heading=node('div','','theme-preview-heading'),modeName=node('strong',words[mode]),defaultBadge=node('span',words.default,'theme-default-badge');heading.append(modeName,defaultBadge);
  const banner=node('div','','theme-preview-banner');banner.append(node('small',tr(content.brand)),node('strong',words.example));
  const body=node('div','','theme-preview-body'),sampleCard=node('div','','theme-preview-card'),cta=node('span',words.action,'theme-preview-action');
  sampleCard.append(node('strong',words.property),node('p',words.sample),cta);body.append(sampleCard);preview.append(heading,banner,body);previewGrid.append(preview);previewViews.push({preview,defaultBadge,mode});
 }
 previews.append(previewGrid);
 const settings=card(words.settings),modeHelp=node('p','','theme-mode-help');
 settings.append(modeHelp,node('p',words.language,'theme-mode-help'));
 for(const key of Object.keys(appearance).filter(key=>!['palette','brandColor','accent'].includes(key)))field(settings,appearance,key,['appearance'],{onChange:refresh});
 function refresh(){
  const selected=options.find(preset=>preset.id===appearance.palette)||options[options.length-1];status.textContent=words.selected+tr(selected.label);
  for(const choice of choiceViews){choice.input.checked=choice.preset.id===appearance.palette;if(choice.preset.id==='custom'){const swatches=choice.swatches.children;swatches[0].style.backgroundColor=appearance.brandColor;swatches[1].style.backgroundColor=appearance.accent;}}
  custom.hidden=appearance.palette!=='custom';
  for(const key of ['brandColor','accent']){const control=colourInputs[key];if(control.input.value!==appearance[key])control.input.value=appearance[key];control.value.textContent=appearance[key].toUpperCase();}
  for(const {preview,defaultBadge,mode}of previewViews){T.apply(preview,appearance,mode);defaultBadge.hidden=mode!==appearance.defaultTheme;}
  modeHelp.textContent=window.JSA_FEATURES?.enabled(content,'themeSwitch')===false?words.lockedMode:words.visitorMode;
 }
 refresh();
}

function renderWebsiteControls(){
 const F=window.JSA_FEATURES,ed=$('#editor');
 if(!F){ed.append(node('div','Website controls did not load. Refresh the admin page and try again. / کنٹرول لوڈ نہیں ہوئے، صفحہ دوبارہ کھولیں۔','help'));return;}
 const tr=value=>value?.[uiLang]||value?.en||'',normalize=value=>String(value).normalize('NFKC').toLocaleLowerCase().replace(/[\u064B-\u065F\u0670]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').trim();
 const words=uiLang==='ur'?{
  intro:'اپنی مرضی کے صفحات اور فیچرز آن یا آف کریں، پھر Publish changes دبائیں۔ آف کرنے سے محفوظ تفصیل یا تصاویر حذف نہیں ہوں گی۔ ایڈمن پینل دستیاب رہے گا۔',
  search:'صفحہ یا فیچر تلاش کریں…',clear:'تلاش صاف کریں',empty:'کوئی کنٹرول نہیں ملا۔ دوسرا لفظ لکھیں یا تلاش صاف کریں۔',on:'آن',off:'آف',
  paused:'اس ترتیب کو Publish کرنے پر پبلک ویب سائٹ عارضی طور پر بند ہوگی۔ ایڈمن پینل دستیاب رہے گا؛ دوبارہ آن کرکے Publish کیا جا سکتا ہے۔',
  active:'ویب سائٹ آن ہے۔ نیچے ہر صفحے اور فیچر کی الگ ترتیب منتخب کریں۔',blocked:'فی الحال نظر نہیں آئے گا کیونکہ یہ بند ہے: ',hint:'آپ کی آن والی ترتیب محفوظ ہے۔ متعلقہ کنٹرول دوبارہ آن کرنے پر یہ فیچر واپس آ جائے گا۔'
 }:{
  intro:'Switch pages and features on or off, then Publish changes. Turning a switch off keeps its saved content and images. Your admin panel remains available.',
  search:'Find a page or feature…',clear:'Clear search',empty:'No matching controls. Try another word or clear the search.',on:'On',off:'Off',
  paused:'Publishing this configuration pauses the public website. Admin remains available; turn the website back on and Publish to restore it.',
  active:'The website is on. Choose the individual pages and features below.',blocked:'Currently hidden because this is off: ',hint:'Your On choice is retained. This feature returns when its related control is enabled again.'
 };
 const aliases={siteEnabled:'website online maintenance pause band chalu',pageHome:'home homepage front',pageProperties:'property gallery poster plots makan zameen',pageOwner:'owner profile malik rana irfan',pageContact:'contact rabta phone',pageOffice:'office daftar location',whatsapp:'whatsapp wa rabta',call:'phone call rabta',homeServices:'services khidmat',propertySearch:'search filter qeemat price raqba area location',announcements:'announcement ticker elan moving heading',memorial:'dua quran tilawat khursheed',developer:'developer asad ajtech',officeHours:'timing waqt daftar'};
 const lookup=new Map(F.catalog.map(item=>[item.key,item])),rows=new Map(),groupViews=[];
 const normalizeLabel=label=>normalize([label.en,label.ur].join(' '));
 ed.append(node('div',words.intro,'help feature-help'));
 const master=node('div','','card feature-master'),masterNote=node('p','','feature-master-note');
 masterNote.id='feature-master-note';masterNote.setAttribute('role','status');master.append(masterNote);ed.append(master);
 const tools=node('div','','toolbar sticky-search feature-tools'),search=node('input','','search');
 search.id='feature-control-search';search.type='search';search.autocomplete='off';search.spellcheck=false;search.placeholder=words.search;search.value=controlQuery;search.setAttribute('aria-label',words.search);search.setAttribute('aria-controls','feature-control-groups');
 const clear=button(words.clear,()=>{controlQuery='';search.value='';filter();search.focus();},'feature-clear');
 tools.append(search,clear);ed.append(tools);
 const results=node('p','','feature-results');results.id='feature-control-results';results.setAttribute('role','status');results.setAttribute('aria-live','polite');
 const effective=node('p','','note feature-config-summary');effective.id='feature-control-summary';
 const groups=node('div','','feature-groups');groups.id='feature-control-groups';
 const empty=node('div',words.empty,'empty feature-no-results');empty.id='feature-control-empty';empty.hidden=true;
 ed.append(results,effective,groups,empty);
 function blockers(item,seen=new Set()){
  const found=new Set();
  for(const key of item.parents||[]){if(seen.has(key))continue;seen.add(key);const parent=lookup.get(key);if(!parent)continue;if(!F.raw(content,key))found.add(key);else for(const ancestor of blockers(parent,seen))found.add(ancestor);}
  return [...found];
 }
 function makeRow(item){
  const row=node('article','','feature-toggle-row');row.dataset.featureKey=item.key;
  const info=node('div','','feature-copy'),title=node('h3',tr(item.label),'feature-title'),description=node('p',tr(item.description),'feature-description'),dependency=node('p','','feature-dependency');
  title.id='feature-label-'+item.key;description.id='feature-description-'+item.key;dependency.id='feature-dependency-'+item.key;dependency.hidden=true;
  info.append(title,description,dependency);
  const label=node('label','','feature-switch'),input=node('input'),track=node('span','','feature-track'),state=node('span','','feature-switch-state');
  input.id='feature-'+item.key;input.type='checkbox';input.setAttribute('role','switch');input.dataset.featureControl=item.key;
  input.setAttribute('aria-labelledby',title.id);input.setAttribute('aria-describedby',description.id+' '+dependency.id);
  track.setAttribute('aria-hidden','true');state.setAttribute('aria-hidden','true');label.append(input,track,state);
  input.addEventListener('change',()=>{F.set(content,item.key,input.checked);changed();updateStates();});
  row.append(info,label);
  row.dataset.search=normalize(item.key+' '+normalizeLabel(item.label)+' '+normalizeLabel(item.description)+' '+(aliases[item.key]||''));
  rows.set(item.key,{item,row,input,state,dependency});return row;
 }
 const masterItem=lookup.get('siteEnabled');if(masterItem)master.prepend(makeRow(masterItem));
 for(const group of F.groups){
  const items=F.catalog.filter(item=>item.group===group.id&&item.key!=='siteEnabled');if(!items.length)continue;
  const section=node('details','','feature-group');section.dataset.featureGroup=group.id;section.open=controlOpenGroups.has(group.id);
  const heading=node('summary'),title=node('span',tr(group.label)),count=node('span',String(items.length),'feature-group-count');count.setAttribute('aria-hidden','true');heading.append(title,count);
  const list=node('div','','feature-group-list');items.forEach(item=>list.append(makeRow(item)));
  section.append(heading,list);section.addEventListener('toggle',()=>{if(section.isConnected&&!controlQuery.trim()){if(section.open)controlOpenGroups.add(group.id);else controlOpenGroups.delete(group.id);}});
  groups.append(section);groupViews.push({section,count,items});
 }
 function updateStates(){
  let enabled=0;
  for(const view of rows.values()){
   const configured=F.raw(content,view.item.key),shown=F.enabled(content,view.item.key);if(shown)enabled++;
   view.input.checked=configured;view.input.setAttribute('aria-checked',String(configured));view.state.textContent=configured?words.on:words.off;
   view.row.dataset.effective=shown?'on':configured?'blocked':'off';
   const parents=configured&&!shown?blockers(view.item):[];
   view.dependency.hidden=!parents.length;
   view.dependency.textContent=parents.length?words.blocked+parents.map(key=>tr(lookup.get(key).label)).join(uiLang==='ur'?'، ':', ')+'. '+words.hint:'';
  }
  const siteOn=F.raw(content,'siteEnabled');master.dataset.paused=String(!siteOn);masterNote.textContent=siteOn?words.active:words.paused;
  effective.textContent=uiLang==='ur'?`اس ترتیب میں ${F.catalog.length} میں سے ${enabled} کنٹرول فعال ہیں۔ تبدیلیاں Publish کرنے پر لاگو ہوں گی۔`:`Selected configuration: ${enabled} of ${F.catalog.length} controls enabled. Publish changes to apply.`;
 }
 function filter(){
  const words=normalize(controlQuery).split(/\s+/).filter(Boolean);let shown=0;
  for(const view of groupViews){let count=0;for(const item of view.items){const row=rows.get(item.key).row;row.hidden=!words.every(word=>row.dataset.search.includes(word));if(!row.hidden)count++;}
   shown+=count;view.section.hidden=!count;view.count.textContent=String(count);view.section.open=words.length?count>0:controlOpenGroups.has(view.section.dataset.featureGroup);
  }
  clear.hidden=!controlQuery;empty.hidden=shown>0;
  results.textContent=uiLang==='ur'?`${shown} صفحات اور فیچرز کے کنٹرول${words.length?' ملے':''}`:`${shown} ${words.length?'matching':'page and feature'} ${shown===1?'switch':'switches'}`;
 }
 search.addEventListener('input',()=>{controlQuery=search.value;filter();});
 search.addEventListener('keydown',event=>{if(event.key==='Escape'&&search.value){event.preventDefault();event.stopPropagation();controlQuery='';search.value='';filter();}});
 updateStates();filter();
}
function renderWeeklyHours(){
 const c=card('Weekly office hours / ہر دن کے اوقات');c.append(node('p','Optional: choose Open, Closed or Not set for each day. Turn on the weekly schedule to show it on the Office page. Your existing hours remain saved.'));
 const weekly=content.office.weekly, switchLabel=node('label','Use weekly schedule / ہر دن کے اوقات دکھائیں'),toggle=node('input');toggle.type='checkbox';toggle.checked=weekly.enabled;toggle.onchange=()=>{weekly.enabled=toggle.checked;changed()};switchLabel.append(toggle);c.append(switchLabel);
 const names=[['Monday','پیر'],['Tuesday','منگل'],['Wednesday','بدھ'],['Thursday','جمعرات'],['Friday','جمعہ'],['Saturday','ہفتہ'],['Sunday','اتوار']];
 weekly.days.forEach((day,i)=>{const row=node('div','','office-week-editor');row.append(node('strong',names[i].join(' / ')));const status=node('select');status.setAttribute('aria-label',names[i][0]+' status');for(const [value,label] of [['unset','Not set / مقرر نہیں'],['open','Open / کھلا'],['closed','Closed / بند']]){const o=node('option',label);o.value=value;status.append(o)}status.value=day.status;status.onchange=()=>{day.status=status.value;changed()};row.append(status);
 for(const [key,label] of [['opening','Opening / کھلنے کا وقت'],['closing','Closing / بند ہونے کا وقت']]){const l=node('label',label),input=node('input');input.type='time';input.value=day[key];input.oninput=()=>{day[key]=input.value;changed()};l.append(input);row.append(l)}c.append(row)});
}
function renderLabels(){const box=$('.label-fields');box.replaceChildren();Object.keys(content.labels).filter(k=>(k+' '+content.labels[k].en+' '+content.labels[k].ur).toLowerCase().includes(query.toLowerCase())).forEach(k=>{const c=node('div','','card');field(c,content.labels,k,['labels']);box.append(c)})}
function addProperty(){if(!propertyEditor){message(uiLang==='ur'?'پراپرٹی ایڈیٹر لوڈ نہیں ہوا۔ صفحہ دوبارہ کھولیں۔':'Property editor did not load. Refresh this page.',true);return;}propertyEditor.add();}
function validatePropertySearchDrafts(){}
function renderProperties(){if(propertyEditor)propertyEditor.mount($('#editor'));else $('#editor').append(node('p','Property editor did not load. Please refresh. / پراپرٹی ایڈیٹر لوڈ نہیں ہوا۔'));}
async function uploadPrepared(prepared){
 requireAdmin();const path='images/'+crypto.randomUUID()+'.'+prepared.extension;
 const {error}=await client.storage.from(cfg.bucket).upload(path,prepared.blob,{contentType:prepared.blob.type,upsert:false,cacheControl:'31536000'});if(error)throw error;
 return client.storage.from(cfg.bucket).getPublicUrl(path).data.publicUrl;
}
async function uploadPropertyPhoto(file){
 requireAdmin();if(!window.JSA_MEDIA?.preparePropertyImage)throw Error('Property image tools did not load. Please refresh.');
 message('Preparing poster and preview / پوسٹر اور چھوٹی تصویر تیار ہو رہی ہے…');
 const prepared=await window.JSA_MEDIA.preparePropertyImage(file);requireAdmin();
 const src=await uploadPrepared(prepared.full);
 try{const thumbnail=await uploadPrepared(prepared.thumbnail);return {src,thumbnail,width:prepared.full.width,height:prepared.full.height};}
 catch(error){replacedImages.add(src);queueRecoverySave();throw Error('The full image uploaded, but its preview failed. Try again; the unused upload can be reviewed in Image library. / مکمل تصویر اپ لوڈ ہوئی مگر چھوٹی کاپی نہ بن سکی۔ دوبارہ کوشش کریں۔');}
}
async function uploadShareImage(file){
 requireAdmin();if(!window.JSA_MEDIA?.prepareShareImage)throw Error('Preview image tools did not load. Refresh this page. / پیش منظر کے ٹول لوڈ نہیں ہوئے۔ صفحہ دوبارہ کھولیں۔');
 message('Preparing link preview poster / لنک پیش منظر کا پوسٹر تیار ہو رہا ہے…');
 const prepared=await window.JSA_MEDIA.prepareShareImage(file);requireAdmin();
 const src=await uploadPrepared(prepared);
 return {src,width:prepared.width,height:prepared.height,type:prepared.blob.type};
}
async function uploadImage(file,preset='photo'){
 requireAdmin();
 if(!window.JSA_MEDIA)throw Error('Image tools did not load. Please refresh the admin page.');
 message('Preparing image / تصویر تیار ہو رہی ہے…');
 const prepared=await window.JSA_MEDIA.prepareImage(file,preset);
 requireAdmin();
 const path='images/'+crypto.randomUUID()+'.'+prepared.extension;
 const {error}=await client.storage.from(cfg.bucket).upload(path,prepared.blob,{contentType:prepared.blob.type,upsert:false,cacheControl:'31536000'});
 if(error)throw error;
 return client.storage.from(cfg.bucket).getPublicUrl(path).data.publicUrl;
}
async function prepareOnlineImages(){
 requireAdmin();
 if(!window.JSA_MEDIA)throw Error('Image tools did not load. Please refresh the admin page.');
 const sources=window.JSA_MEDIA.collectBundledImages(content);
 if(!sources.length){message('All current image links are already online.');return}
 const replacements=new Map(),failed=[];
 for(const source of sources){
  requireAdmin();
  try{
   const url=new URL('../'+source.src,document.baseURI);
   if(url.origin!==location.origin)throw Error('Use the deployed admin page to copy existing images.');
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
   let blob;
   try{
    const response=await fetch(url.href,{signal:controller.signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)throw Error('Image could not be read.');
    blob=await response.blob();
   }finally{clearTimeout(timer)}
   const name=source.src.split('/').pop();
   const mime=/\.(jpe?g)$/i.test(name)?'image/jpeg':/\.png$/i.test(name)?'image/png':/\.webp$/i.test(name)?'image/webp':blob.type;
   const uploaded=await uploadImage(new File([blob],name,{type:mime}),source.preset);
   replacements.set(source.src,uploaded);
  }catch(error){failed.push(source.src)}
 }
 requireAdmin();
 const count=window.JSA_MEDIA.replaceBundledImages(content,replacements);
 if(count)changed();
 render();
 const result=count+' image reference(s) prepared in the editor. Review and Publish changes to use the online copies.';
 message(result+(failed.length?' '+failed.length+' image(s) could not be copied; their existing links were kept.':''),!count&&failed.length>0);
}
async function freshPublished(){const {data,error}=await client.from('jsa_content').select('content,updated_at').eq('id','website').maybeSingle();if(error)throw error;return data}
function storagePath(url){try{const u=new URL(url),base=new URL(cfg.url);const prefix='/storage/v1/object/public/'+cfg.bucket+'/images/';if(u.origin!==base.origin||!u.pathname.startsWith(prefix)||u.search||u.hash)return null;const name=decodeURIComponent(u.pathname.slice(prefix.length));if(!/^[a-f0-9-]{36}\.(webp|png|jpe?g)$/i.test(name))return null;return 'images/'+name}catch(e){return null}}
function referenced(url,...objects){let name='';try{name=decodeURIComponent(new URL(url).pathname.split('/').pop()||'')}catch(e){return true}if(!name)return true;return objects.some(obj=>{const serialized=JSON.stringify(obj||{});return serialized.includes(url)||serialized.includes(name)});}
async function cleanReplacedImages(savedStamp){let deleted=0,kept=0,failed=0;for(const url of [...replacedImages]){const path=storagePath(url);if(!path){replacedImages.delete(url);kept++;continue}try{const remote=await freshPublished();if(!remote||remote.updated_at!==savedStamp||referenced(url,content,remote.content,window.SITE_CONTENT,allDraftMedia())){kept++;continue}const result=await client.storage.from(cfg.bucket).remove([path]);if(result.error){failed++;continue}replacedImages.delete(url);deleted++}catch(e){failed++}}return {deleted,kept,failed}}
async function renderMedia(){
 const panel=card(uiLang==='ur'?'تصویری لائبریری':'Image library');
 panel.append(node('p',uiLang==='ur'?'استعمال شدہ اور غیر استعمال شدہ تصاویر الگ دیکھیں۔ مستقل حذف سے پہلے اصل فائل کا بیک اپ رکھیں۔':'Filter used and unused images. Keep a copy of original files before permanent deletion.','note'));
 const bundled=window.JSA_MEDIA?.collectBundledImages(content)||[];
 if(bundled.length){const online=node('details','','collection-item');online.append(node('summary','Move '+bundled.length+' current repository images online / موجودہ تصاویر آن لائن منتقل کریں'));online.append(node('p','Existing links stay until you review and publish the online copies.'));const prepare=button('Prepare online copies / آن لائن کاپیاں تیار کریں',()=>task(async()=>{prepare.disabled=true;try{await prepareOnlineImages()}finally{if(prepare.isConnected)prepare.disabled=false}}));online.append(prepare);panel.append(online);}
 const uploadLabel=node('label',uiLang==='ur'?'تصاویر اپ لوڈ کریں':'Upload images'),upload=node('input');upload.type='file';upload.multiple=true;upload.accept='image/jpeg,image/png,image/webp';uploadLabel.append(upload);panel.append(uploadLabel);
 upload.onchange=()=>task(async()=>{upload.disabled=true;try{for(const file of upload.files)await uploadImage(file);render()}finally{upload.disabled=false}});
 const tools=node('div','','media-library-tools'),search=node('input'),filter=node('select'),count=node('p','','note');search.type='search';search.placeholder=uiLang==='ur'?'پراپرٹی یا فائل تلاش کریں…':'Find a property or file…';search.setAttribute('aria-label',search.placeholder);filter.setAttribute('aria-label','Image usage / تصویر کا استعمال');for(const [id,en,ur]of [['all','All images','تمام تصاویر'],['unused','Unused only','صرف غیر استعمال شدہ'],['used','In use','استعمال شدہ']]){const option=node('option',uiLang==='ur'?ur:en);option.value=id;filter.append(option)}tools.append(search,filter);panel.append(tools,count);
 const grid=node('div','','media-grid'),pager=node('div','','property-pagination');panel.append(grid,pager);let page=1,all=[],published=null;
 await task(async()=>{requireAdmin();for(let offset=0;;offset+=100){const {data,error}=await client.storage.from(cfg.bucket).list('images',{limit:100,offset,sortBy:{column:'created_at',order:'desc'}});if(error)throw error;all.push(...data.filter(x=>x.id));if(data.length<100)break;}published=(await freshPublished())?.content;if(!panel.isConnected)return;draw();});
 search.oninput=()=>{page=1;draw()};filter.onchange=()=>{page=1;draw()};
 function info(file){const url=client.storage.from(cfg.bucket).getPublicUrl('images/'+file.name).data.publicUrl;const used=referenced(url,content,published,window.SITE_CONTENT,allDraftMedia());let label='';let thumb=url;for(const p of [...content.gallery,...content.advertisements,...content.profileGallery.posts,...(allDraftMedia()||[])])if(referenced(url,p)){label=[p.id,p.title?.[uiLang]||p.title?.en||p.title?.ur||p.caption?.[uiLang]||p.caption?.en||p.caption?.ur].filter(Boolean).join(' · ');for(const photo of p.photos||[])if(photo&&typeof photo==='object'&&photo.src===url&&photo.thumbnail)thumb=photo.thumbnail;break;}if(!label)for(const [key,name]of [['logo','Logo'],['portrait','Owner picture'],['heroImage','Homepage banner'],['poster','Business poster']])if(content[key]===url){label=name;break;}return {file,url,used,label,thumb};}
 function draw(){grid.replaceChildren();pager.replaceChildren();const entries=all.map(info);const terms=search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);const matches=entries.filter(x=>(filter.value==='all'||(filter.value==='used')===x.used)&&terms.every(word=>(x.label+' '+x.file.name).toLocaleLowerCase().includes(word)));const pages=Math.max(1,Math.ceil(matches.length/24));page=Math.min(page,pages);count.textContent=all.length+' files · '+(all.reduce((sum,x)=>sum+(Number(x.metadata?.size)||0),0)/1048576).toFixed(1)+' MB · '+matches.length+' shown by filter';
 if(!matches.length)grid.append(node('p',uiLang==='ur'?'اس فلٹر میں کوئی تصویر نہیں۔':'No images match this filter.'));
 for(const item of matches.slice((page-1)*24,page*24)){const card=node('article','','media-library-card'),image=node('img');image.src=item.thumb;image.alt=item.label||'Uploaded image';image.loading='lazy';image.decoding='async';const title=node('strong',item.label||(uiLang==='ur'?'غیر منسلک تصویر':'Unassigned image')),name=node('small',item.file.name,'media-filename');name.title=item.file.name;const usage=node('span',item.used?(uiLang==='ur'?'استعمال شدہ':'In use'):(uiLang==='ur'?'غیر استعمال شدہ':'Unused'),'badge');const actions=node('div','','actions');actions.append(button(uiLang==='ur'?'لنک کاپی کریں':'Copy link',()=>task(async()=>{await navigator.clipboard.writeText(item.url);message('Image link copied.')})));const remove=button(uiLang==='ur'?'مستقل حذف کریں':'Delete permanently',()=>task(async()=>{requireAdmin();const fresh=(await freshPublished())?.content;if(referenced(item.url,content,fresh,window.SITE_CONTENT,allDraftMedia()))throw Error('This image is in use by published content or a local draft. Remove the reference first. / یہ تصویر شائع شدہ مواد یا مسودے میں استعمال ہو رہی ہے۔');if(!confirm('Permanently delete this unused file? A content-only JSON backup cannot restore its image. / یہ غیر استعمال شدہ فائل مستقل حذف کریں؟ صرف JSON بیک اپ تصویر واپس نہیں لا سکتا۔'))return;const result=await client.storage.from(cfg.bucket).remove(['images/'+item.file.name]);if(result.error)throw result.error;all=all.filter(f=>f.name!==item.file.name);replacedImages.delete(item.url);queueRecoverySave();draw();message('Unused image permanently deleted. / غیر استعمال شدہ تصویر مستقل حذف ہو گئی۔');}),'danger');remove.disabled=item.used;if(item.used)remove.title=uiLang==='ur'?'استعمال شدہ تصویر حذف نہیں ہو سکتی':'An in-use image cannot be deleted';actions.append(remove);card.append(image,title,name,usage,node('small',((Number(item.file.metadata?.size)||0)/1024).toFixed(0)+' KB'),actions);grid.append(card);}
 const prev=button(uiLang==='ur'?'پچھلا':'← Previous',()=>{page--;draw()});prev.disabled=page<=1;const next=button(uiLang==='ur'?'اگلا':'Next →',()=>{page++;draw()});next.disabled=page>=pages;pager.append(prev,node('span',page+' / '+pages),next);
 }
}
function renderBackup(){
 const drafts=card(uiLang==='ur'?'مقامی مسودوں کا بیک اپ':'Local draft recovery');drafts.append(node('p',uiLang==='ur'?'نامکمل پراپرٹی، پوسٹر اور قسم کے مسودے اسی ڈیوائس پر ہیں۔ یہ فائل انہیں محفوظ کرتی ہے؛ پبلک ویب سائٹ میں شامل نہیں کرتی۔':'Unfinished properties, posters and category definitions stay on this device. This separate file saves those drafts without publishing them.'),button(uiLang==='ur'?'مقامی مسودے ڈاؤن لوڈ کریں':'Download local drafts',saveDraftBackup));
 const draftFile=node('input');draftFile.type='file';draftFile.accept='.json,application/json';draftFile.setAttribute('aria-label',uiLang==='ur'?'مقامی مسودوں کی فائل منتخب کریں':'Choose local draft recovery file');drafts.append(draftFile,button(uiLang==='ur'?'مسودوں کی فائل چیک کریں':'Review draft recovery file',()=>task(async()=>{if(!draftFile.files[0])throw Error('Choose a local draft JSON file first.');if(draftFile.files[0].size>8*1024*1024)throw Error('Draft file is too large.');const raw=JSON.parse(await draftFile.files[0].text());if(raw.version!==1||raw.scope!==cfg.url||raw.userId!==cfg.adminId||!raw.content||typeof raw.savedAt!=='string'||!(raw.baseStamp===null||typeof raw.baseStamp==='string'))throw Error('This draft file belongs to a different site/account or is invalid.');M.normalize(raw.content);if((dirty||draftCount())&&!confirm('Review this recovery file? Download your current drafts first if needed. Current published website is unchanged.'))return;saveRecovery();recoveryCandidate=raw;showRecovery();updateDraftStatus();$('#draft-recovery').scrollIntoView({block:'start'});}))) ;

 const reset=card('Reset options / ری سیٹ');
 reset.append(node('p','Changes are prepared in the editor first. Review them, download a backup, and publish only when ready. Firebase counters and uploaded images are not reset.'));
 reset.append(button('1. Review unused images',()=>navigateSection('media')));
 reset.append(button('2. Reset gallery',()=>{if(!content.gallery.length){message('Gallery is already empty.');return}if(!confirm('Gallery reset will remove '+content.gallery.length+' property listing(s) from the editor. No image files will be deleted. Download backup first if needed. Continue?'))return;if(prompt('Type GALLERY to confirm:')!=='GALLERY'){message('Gallery reset cancelled.');return}content.gallery=[];replacedImages.clear();changed();message('Gallery reset prepared. Review Properties & gallery, then Publish changes.');render()},'danger'));
 reset.append(node('p','3. Website reset: choose your saved content backup below. Current memorial and developer content will be kept. This does not restore deleted images.'));
 const restore=node('input');restore.type='file';restore.accept='.json,application/json';restore.setAttribute('aria-label','Choose backup for website reset');reset.append(restore,button('3. Prepare website reset',()=>task(async()=>{if(!restore.files[0])throw Error('First choose a JSA content backup JSON file.');const raw=JSON.parse(await restore.files[0].text());const next=M.validate(restoreReferenceContent(raw.content||raw));next.remembrance=clone(content.remembrance);next.memorial=clone(content.memorial);next.developer=clone(content.developer);M.validate(next);if(!confirm('Restore website content from selected backup? Gallery, text and settings can change. Current memorial and developer settings stay. No images, Firebase counters or private notes will be deleted. Download a current backup first.'))return;if(prompt('Type RESET to confirm:')!=='RESET'){message('Website reset cancelled.');return}content=next;replacedImages.clear();changed();render();message('Website reset prepared. Review and Publish changes to apply.')}),'danger'));
 const c=card('Keep a copy of your content');c.append(node('p','JSON backup includes public content only. Images, private inquiry notes and Firebase counters are separate. Keep original images on your computer too.'),button('Download content backup',saveBackup));const d=card('Restore public content');d.append(node('p','Choose a JSON backup, review it, then Publish changes. This does not restore deleted images.'));const file=node('input');file.type='file';file.accept='.json,application/json';file.onchange=()=>task(async()=>{if(!file.files[0])return;const raw=JSON.parse(await file.files[0].text());const next=M.validate(restoreReferenceContent(raw.content||raw));if(confirm('Load this backup into the editor? Current unsaved edits will be replaced.')){content=next;changed();render();message('Backup loaded. Review and publish when ready.')}});d.append(file);
 const snapshot=card('Content export & static SEO');snapshot.append(node('p','Export site-content.js to keep an optional copy for the admin setup. Public pages use the current published Supabase record; if it cannot load, visitors see a retry button instead of an old copy. On Netlify, Link preview & SEO manages the published preview after the one-time preview update is deployed. The SEO JSON and apply-seo.py remain available for GitHub Pages or other static hosting.'));
 snapshot.append(button('Export site-content.js',()=>download('site-content.js','window.SITE_CONTENT = '+JSON.stringify(content,null,2)+';\n','text/javascript')),button('Export static SEO file',()=>download('jsa-seo.json',JSON.stringify({seo:content.seo,featureControls:content.featureControls},null,2))));
 if(window.JSA_BACKUP_TOOLS)window.JSA_BACKUP_TOOLS.render({container:$('#editor'),client,config:cfg,lang:uiLang,getContent:()=>content,restoreContent:next=>{content=M.validate(restoreReferenceContent(next));replacedImages.clear();changed();render();},requireAdmin,message,task});
}
async function renderInquiries(){const c=card('Private enquiry notes');c.append(node('p','Manually record enquiries received by phone or WhatsApp. This does not read your messages or calls. Notes save separately from public content.'));let notes=[];const list=node('div');c.append(list);const add=button('+ Add enquiry note',()=>editNote());c.insertBefore(add,list);await task(async()=>{requireAdmin();const {data,error}=await client.from('jsa_inquiries').select('*').order('created_at',{ascending:false}).limit(200);if(error){throw Error('Private notes are not set up yet. Run ADMIN-SETUP.sql from the download in Supabase SQL Editor. '+error.message)}notes=data;draw()});
 function draw(){list.replaceChildren();if(!notes.length)list.append(node('p','No enquiry notes yet.'));for(const row of notes){const box=node('div','','collection-item');box.append(node('strong',row.name||'Enquiry'),node('p',[row.phone,row.reference,row.status].filter(Boolean).join(' · ')),node('p',row.notes||''),button('Edit',()=>editNote(row)),button('Delete',()=>task(async()=>{if(!confirm('Delete this private enquiry note?'))return;const {error}=await client.from('jsa_inquiries').delete().eq('id',row.id);if(error)throw error;notes=notes.filter(x=>x.id!==row.id);draw()}),'danger'));list.append(box)}if(notes.length===200)list.append(node('p','Showing the latest 200 notes. Export retrieves all notes.'));list.append(button('Export all private notes',()=>task(async()=>{const out=[];for(let start=0;;start+=500){const {data,error}=await client.from('jsa_inquiries').select('*').order('created_at').range(start,start+499);if(error)throw error;out.push(...data);if(data.length<500)break;}download('JSA-private-inquiries.json',JSON.stringify(out,null,2))})));}
 function editNote(row){const edit=node('div','','collection-item');edit.dataset.privateNoteEditor='true';edit.dataset.dirty='false';const value=row?clone(row):{name:'',phone:'',reference:'',status:'new',notes:''};const inputs={};for(const k of ['name','phone','reference','status','notes']){const label=node('label',k),i=node(k==='notes'?'textarea':k==='status'?'select':'input');if(k==='status')for(const v of ['new','contacted','closed']){const o=node('option',v);o.value=v;i.append(o)}i.value=value[k]||'';i.oninput=()=>{edit.dataset.dirty='true';};inputs[k]=i;label.append(i);edit.append(label)}const save=button('Save private note',()=>task(async()=>{save.disabled=true;try{const data=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]));if(!data.name.trim())throw Error('Enter a customer name.');const result=row?await client.from('jsa_inquiries').update(data).eq('id',row.id).select().single():await client.from('jsa_inquiries').insert(data).select().single();if(result.error)throw result.error;if(row)notes=notes.map(n=>n.id===row.id?result.data:n);else notes.unshift(result.data);edit.remove();draw();message('Private note saved.')}finally{save.disabled=false}}),'primary');edit.append(save,button('Cancel',()=>edit.remove()));c.insertBefore(edit,list);inputs.name.focus();}
}
async function loadContent(){
 requireAdmin();const {data,error}=await client.from('jsa_content').select('content,updated_at').eq('id','website').maybeSingle();if(error)throw error;
 content=data?M.validate(M.normalize(data.content)):M.normalize(window.SITE_CONTENT);publishedContent=data?clone(content):{gallery:[]};stamp=data?.updated_at||null;resetEditors();replacedImages.clear();if(data)window.JSA_BRANDING?.applyPublished(data.content);markClean();
 recoveryCandidate=null;try{const previous=recoveryStore?.read();if(previous&&(previous.dirty||previous.properties?.drafts?.length||previous.posters?.drafts?.length||previous.catalogue))recoveryCandidate=previous;}catch(error){recoveryError=true;message(error.message,true)}
 if(!navigationReady)initializeNavigation();else writeNavigation(true);render();showRecovery();updateDraftStatus();
}
function showPublishError(error){const box=$('#publish-errors');box.replaceChildren();box.hidden=false;box.setAttribute('role','alert');box.append(node('strong',uiLang==='ur'?'شائع نہیں ہو سکا':'Changes were not published'),node('p',error.message));const target=/office/i.test(error.message)?'office':/appearance|font|colour|color/i.test(error.message)?'appearance':/property|photo|JEA-/i.test(error.message)?'properties':'';if(target)box.append(button(uiLang==='ur'?'متعلقہ حصہ کھولیں':'Open the affected section',()=>navigateSection(target)));box.append(button(uiLang==='ur'?'بند کریں':'Dismiss',()=>box.hidden=true));box.focus();box.scrollIntoView?.({block:'nearest'});}
async function publish(){
 requireAdmin();if(reviewPendingRecovery())return;$('#publish-errors').hidden=true;
 try{M.validate(content);}catch(error){showPublishError(error);return;}
 const payload={id:'website',content:clone(content),updated_at:new Date().toISOString()};let result;
 if(stamp)result=await client.from('jsa_content').update(payload).eq('id','website').eq('updated_at',stamp).select('updated_at');else result=await client.from('jsa_content').insert(payload).select('updated_at');
 if(result.error){showPublishError(result.error);return;}if(result.data.length!==1){showPublishError(new Error('Another tab changed the website. Download your draft/backup, then Reload before publishing. / دوسری جگہ ویب سائٹ اپ ڈیٹ ہوئی ہے۔ مسودہ محفوظ کریں اور دوبارہ لوڈ کریں۔'));return;}
 stamp=result.data[0].updated_at;publishedContent=clone(payload.content);propertyEditor?.refreshStatus?.();sharePreviewView?.refresh?.();window.JSA_BRANDING?.applyPublished(payload.content);let cleaning={deleted:0,kept:0,failed:0};if(replacedImages.size)cleaning=await cleanReplacedImages(stamp);
 if(JSON.stringify(content)===JSON.stringify(payload.content)){markClean();message('Published. '+cleaning.deleted+' replaced image(s) removed; '+(cleaning.kept+cleaning.failed)+' kept or pending. Local drafts are not published. / تبدیلیاں شائع ہیں؛ مقامی پراپرٹی مسودے پبلک نہیں ہوئے۔');}else{changed();message('The submitted version is published. Your newer changes are still unpublished.');}
 saveRecovery();
}
let loadingTimer=0;
function setAdminLoading(show,workspace=false){const panel=$('#admin-loading');if(!panel)return;clearTimeout(loadingTimer);panel.hidden=!show;panel.setAttribute('aria-busy',String(show));$('#admin-loading-slow').hidden=true;if(show){$('#login-panel').hidden=true;$('#workspace').hidden=true;const heading=panel.querySelector('h1');heading.dataset.shellText=workspace?'loadingWorkspace':'checkingSession';heading.textContent=uiLang==='ur'?(workspace?'آپ کا ورک اسپیس لوڈ ہو رہا ہے…':'ایڈمن سیشن چیک ہو رہا ہے…'):(workspace?'Loading your workspace…':'Checking your admin session…');loadingTimer=setTimeout(()=>{$('#admin-loading-slow').hidden=false;},8000);}else window.JSA_ADMIN_STARTUP?.complete();}
async function enter(){
 setAdminLoading(true,true);
 try{const {data,error}=await client.auth.getUser();if(error)throw error;if(data.user?.id!==cfg.adminId){await client.auth.signOut();throw Error('This account is not the Main Admin.');}allowed=true;try{recoveryStore=window.JSA_DRAFT_STORE?.create({storage:localStorage,scope:cfg.url,userId:data.user.id});}catch(error){recoveryError=true;message('Local draft storage is unavailable. Download backups before leaving.',true)}await loadContent();setAdminLoading(false);$('#login-panel').hidden=true;$('#workspace').hidden=false;$('#logout').hidden=false;$('#admin-home-link').href='#overview';window.JSA_ADMIN_UI?.setAuthenticated(true);updateNavigationControls();}
 catch(error){allowed=false;setAdminLoading(false);$('#workspace').hidden=true;$('#login-panel').hidden=false;$('#logout').hidden=true;window.JSA_ADMIN_UI?.setAuthenticated(false);throw error;}
}
function locked(){sharePreviewView?.();sharePreviewView=null;saveRecovery();allowed=false;navigationReady=false;navigationEntry=null;navigationViews.clear();sectionViews.clear();content=M.normalize(window.SITE_CONTENT);publishedContent=null;stamp=null;dirty=false;replacedImages.clear();resetEditors();recoveryCandidate=null;recoveryStore=null;clearTimeout(recoveryTimer);$('#editor').replaceChildren();$('#workspace').hidden=true;$('#logout').hidden=true;setAdminLoading(false);$('#login-panel').hidden=false;$('#admin-home-link').href='../index.html';window.JSA_ADMIN_UI?.setAuthenticated(false);window.JSA_BRANDING?.refresh();}
$('#login-form').onsubmit=e=>{e.preventDefault();task(async()=>{if(!client)throw Error('Admin files did not load. Refresh or check the SDK file.');$('#login-button').disabled=true;try{const {error}=await client.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});$('#password').value='';if(error)throw error;await enter();}finally{$('#login-button').disabled=false}})};
$('#logout').onclick=()=>{if(!canNavigate())return;task(async()=>{if((dirty||draftCount())&&!confirm('Sign out? Unpublished edits stay in local recovery on this device. / سائن آؤٹ کریں؟ غیر شائع شدہ کام اسی ڈیوائس پر مسودے میں رہے گا۔'))return;saveRecovery();const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;locked()});};
$('#publish').onclick=()=>task(publish);$('#export').onclick=saveBackup;$('#reload').onclick=()=>{if(!canNavigate())return;if(!dirty||confirm('Reload published content? Your current edits can be recovered from the local draft. / شائع شدہ مواد دوبارہ لوڈ کریں؟ موجودہ تبدیلیاں مقامی مسودے سے بحال ہو سکتی ہیں۔')){saveRecovery();task(loadContent)}};
$('#admin-back').onclick=adminBack;$('#admin-overview').onclick=()=>navigateSection('overview');$('#admin-home-link').onclick=event=>{if(allowed){event.preventDefault();navigateSection('overview');}};$('#admin-loading-retry').onclick=()=>location.reload();window.JSA_ADMIN_UI?.onLayerChange(navigationLayerChanged);
const adminFont=$('#admin-font'),adminSize=$('#admin-size');
function applyAdminFont(){document.documentElement.dataset.adminFont=adminFont.value;document.documentElement.style.setProperty('--admin-font-size',adminSize.value+'px');try{localStorage.setItem('jsa-admin-font',adminFont.value);localStorage.setItem('jsa-admin-size',adminSize.value)}catch(e){}}
try{adminFont.value=localStorage.getItem('jsa-admin-font')||'modern';adminSize.value=localStorage.getItem('jsa-admin-size')||'15'}catch(e){}if(!adminFont.value)adminFont.value='modern';if(!adminSize.value)adminSize.value='15';adminFont.onchange=applyAdminFont;adminSize.onchange=applyAdminFont;applyAdminFont();
const themeButton=$('#admin-theme');
function applyAdminTheme(mode){document.documentElement.dataset.adminTheme=mode;if(window.JSA_ADMIN_UI)window.JSA_ADMIN_UI.updateTheme(mode,uiLang);else themeButton.textContent=mode==='dark'?'Light mode':'Dark mode';themeButton.setAttribute('aria-pressed',String(mode==='dark'));}
try{applyAdminTheme(localStorage.getItem('jsa-admin-theme')||'light')}catch(e){applyAdminTheme('light')}
themeButton.onclick=()=>{const mode=document.documentElement.dataset.adminTheme==='dark'?'light':'dark';applyAdminTheme(mode);try{localStorage.setItem('jsa-admin-theme',mode)}catch(e){}};
$('#admin-language').onclick=()=>{if(allowed&&!canNavigate())return;uiLang=uiLang==='en'?'ur':'en';document.documentElement.lang=uiLang;document.documentElement.dir=uiLang==='ur'?'rtl':'ltr';if(allowed)render();else if(window.JSA_ADMIN_UI)window.JSA_ADMIN_UI.syncLanguage(uiLang);else $('#admin-language').textContent=uiLang==='en'?'اردو':'English'};
window.addEventListener('beforeunload',e=>{saveRecovery();if(dirty||(busy&&navigationReady)||recoveryError||document.querySelector('[data-private-note-editor][data-dirty="true"]')){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveRecovery();});
setAdminLoading(true);
try{if(!window.supabase)throw Error('SDK file missing: assets/vendor/supabase.js');client=window.supabase.createClient(cfg.url,cfg.key,{auth:{storage:window.sessionStorage,storageKey:'jsa-admin-session',detectSessionInUrl:false}});client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')locked()});client.auth.getSession().then(({data,error})=>{if(error)throw error;if(data.session)return task(enter);setAdminLoading(false);$('#login-panel').hidden=false;}).catch(e=>{setAdminLoading(false);$('#login-panel').hidden=false;message(e.message,true);});}catch(e){setAdminLoading(false);$('#login-panel').hidden=false;message(e.message,true)}
})();
