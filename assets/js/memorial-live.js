/* Shared totals connect only when the visitor opens the memorial dialog. */
let content=await window.JSA_CONTENT_READY;
const box=document.querySelector('#global-counters');
const status=document.querySelector('#global-status');
const dialog=document.querySelector('#memorial-dialog');

if(box&&status&&dialog){
 const keys=['fatiha','ikhlas','darood','istighfar'];
 let values={},ready=false,connected=false,api=null,state='setup',connectStarted=false;
 const pending=new Set();
 const words={
  setup:['Live totals are not connected yet. Personal counters below still work.','مجموعی گنتی ابھی منسلک نہیں۔ نیچے ذاتی کاؤنٹر استعمال کر سکتے ہیں۔'],
  connecting:['Connecting to live totals…','مجموعی گنتی سے رابطہ ہو رہا ہے…'],
  live:['Live totals across all visitors','تمام زائرین کی مجموعی گنتی'],
  offline:['Connection unavailable. Please try again when online.','رابطہ دستیاب نہیں۔ انٹرنیٹ آنے پر دوبارہ کوشش کریں۔'],
  auth:['Shared totals are unavailable. Please try again later.','مجموعی گنتی دستیاب نہیں۔ بعد میں دوبارہ کوشش کریں۔'],
  error:['Could not save the count. Please try again.','گنتی محفوظ نہیں ہو سکی۔ دوبارہ کوشش کریں۔']
 };
 function tr(value){return value?.[document.documentElement.lang]||value?.en||'';}
 function render(){
  if(!content)return;
  const ur=document.documentElement.lang==='ur';
  status.textContent=words[state][ur?1:0];
  box.replaceChildren();
  keys.forEach((key,i)=>{
   const card=document.createElement('article');
   const heading=document.createElement('h4');
   const number=document.createElement('output');
   const button=document.createElement('button');
   heading.textContent=tr(content.remembrance.counters[i]);
   number.textContent=ready?String(values[key]||0):'—';
   number.setAttribute('aria-live','polite');
   button.textContent=ur?'مجموعی گنتی میں +1':'Add +1 to total';
   button.type='button';
   button.disabled=!ready||!connected||pending.has(key);
   button.onclick=async()=>{
    if(!ready||!connected||pending.has(key)||!api)return;
    pending.add(key);render();
    try{await api.increment(key);state='live';}
    catch(e){state='error';}
    finally{pending.delete(key);render();}
   };
   card.append(heading,number,button);
   box.append(card);
  });
 }
 async function connect(){
  const config=window.MEMORIAL_FIREBASE_CONFIG;
  if(!config?.databaseURL||!config?.apiKey)return;
  state='connecting';render();
  try{
   const [{initializeApp},{getDatabase,ref,onValue,runTransaction},{getAuth,signInAnonymously}]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js'),
    import('https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js')
   ]);
   const app=initializeApp(config,'memorial');
   const db=getDatabase(app);
   try{await signInAnonymously(getAuth(app));}
   catch(error){console.error('Memorial authentication:',error.code);state='auth';render();return;}
   api={increment:key=>runTransaction(ref(db,'memorialCounts/'+key),value=>(value||0)+1,{applyLocally:false})};
   onValue(ref(db,'.info/connected'),snapshot=>{
    connected=snapshot.val()===true;
    state=connected?(ready?'live':'connecting'):'offline';
    render();
   });
   onValue(ref(db,'memorialCounts'),snapshot=>{
    values=snapshot.val()||{};
    ready=true;state=connected?'live':'offline';render();
   },error=>{
    console.error('Memorial database:',error.code);
    ready=false;state='auth';render();
   });
  }catch(error){console.error('Memorial connection:',error.code||error.message);state='auth';render();}
 }
 function connectWhenOpen(){
  if(!content||!dialog.open||connectStarted)return;
  // Set the guard before the first await so repeated opens cannot start another SDK/auth request.
  connectStarted=true;
  void connect();
 }
 new MutationObserver(connectWhenOpen).observe(dialog,{attributes:true,attributeFilter:['open']});
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('jsa:content-updated',()=>{
  content=window.SITE_CONTENT;
  if(!content)return;
  render();
  connectWhenOpen();
 });
 render();
 // The visitor may have opened the dialog while the module was awaiting current content.
 connectWhenOpen();
}
