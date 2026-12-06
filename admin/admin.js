
(()=>{
'use strict';
const $=s=>document.querySelector(s),M=window.JSA_MODEL,cfg=window.JSA_CONFIG;
let client,content=M.normalize(window.SITE_CONTENT),stamp=null,dirty=false,active='overview',allowed=false,busy=0,uiLang='en',query='';
const clone=M.clone,bi=M.bi;
const replacedImages=new Set();
const propertySearchDrafts=new WeakMap();
let controlQuery='';
const controlOpenGroups=new Set(['pages']);
const sections=[['overview','Overview','جائزہ'],['controls','Website controls','ویب سائٹ کنٹرول'],['properties','Properties & gallery','پراپرٹیز اور گیلری'],['media','Image library','تصاویر'],['brand','Brand & owner','برانڈ اور مالک'],['home','Homepage','ہوم پیج'],['services','Services & About','خدمات اور تعارف'],['contact','Contact details','رابطے کی تفصیلات'],['office','Our office','ہمارا دفتر'],['whatsapp-button','WhatsApp button','واٹس ایپ بٹن'],['social','Social media','سوشل میڈیا'],['developer','Developer information','ڈویلپر کی معلومات'],['memorial','Memorial & prayer','یادِ رفتگاں'],['categories','Categories','اقسام'],['navigation','Navigation','مینو'],['appearance','Appearance','تھیم'],['announcement','Announcements','اعلانات'],['seo','SEO & sharing','سرچ اور شیئرنگ'],['inquiries','Private enquiry notes','نجی انکوائری نوٹس'],['labels','Website labels','ویب سائٹ کے الفاظ'],['backup','Backup & restore','بیک اَپ']];
const names={days:'Office days / دفتر کے دن',opening:'Opening time / کھلنے کا وقت',closing:'Closing time / بند ہونے کا وقت',showClock:'Show Pakistan clock / پاکستان کا وقت دکھائیں',category:'Category / قسم',status:'Status / حیثیت',services:'Services / خدمات',sizes:'Plot sizes / پلاٹ سائز',steps:'Enquiry steps / رابطے کے مراحل',faq:'Questions & answers / سوال جواب',brand:'Business name / کاروبار کا نام',owner:'Owner name / مالک',headline:'Main headline / مرکزی عنوان',intro:'Introduction / تعارف',slogan:'Slogan / نعرہ',ownerBio:'Owner biography / مالک کا تعارف',logo:'Business logo / لوگو',portrait:'Owner picture / مالک کی تصویر',heroImage:'Homepage banner / ہوم بینر',poster:'Business poster / پوسٹر',about:'About us / ہمارے بارے میں',installment:'Instalment heading / قسطوں کا عنوان',installmentNote:'Instalment information / قسطوں کی معلومات',officeHours:'Office hours / دفتر کے اوقات',address:'Office address / پتہ',phone:'Display phone / فون نمبر',call:'Call link (tel:+923...)',whatsapp:'WhatsApp link (https://wa.me/923...)',directions:'Google Maps link',email:'Email',tiktok:'TikTok link',caption:'Title / عنوان',alt:'Image description / تصویر کی وضاحت',size:'Size / رقبہ',area:'Location / علاقہ',demand:'Confirmed demand / تصدیق شدہ قیمت',type:'Property type / پراپرٹی کی قسم',id:'Reference / حوالہ نمبر',updated:'Last updated / آخری اپ ڈیٹ',title:'Title / عنوان',text:'Description / تفصیل',name:'Name / نام',url:'Link / لنک',visible:'Show in menu / مینو میں دکھائیں',shape:'Button shape / شکل',position:'Position / جگہ',color:'Button colour / رنگ',profileDetails:'Profile details / پروفائل تفصیلات',menuLayout:'Menu layout / مینو انداز',value:'Detail / تفصیل',platform:'Platform / پلیٹ فارم',fontSize:'Website font size / فونٹ سائز',headingStyle:'Heading style / سرخی کا انداز',palette:'Theme preset / تھیم',headline:'Headline / سرخی',speed:'Scroll duration seconds / دورانیہ (سیکنڈ)',enabled:'Show announcement / اعلان دکھائیں',brandColor:'Brand colour / برانڈ رنگ',font:'English font / انگریزی فونٹ',role:'Role / عہدہ',education:'Education / تعلیم',defaultTheme:'Default theme / ابتدائی تھیم',defaultLanguage:'Default language / ابتدائی زبان',accent:'Accent colour / رنگ',description:'Description / تفصیل',shareImage:'Social sharing picture',image:'Picture / تصویر',icon:'Icon / آئیکن',src:'File link / فائل لنک'};
function node(tag,text='',cls=''){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(label,fn,cls=''){const b=node('button',label,cls);b.type='button';b.onclick=fn;return b}
function message(t,error=false){const e=$('#message');e.textContent=t;e.className=error?'error':'';e.hidden=false;clearTimeout(message.timer);message.timer=setTimeout(()=>e.hidden=true,error?15000:6500)}
function changed(){dirty=true;$('#change-state').dataset.state='dirty';$('#change-state').textContent='Unsaved changes / تبدیلیاں ابھی محفوظ نہیں';}
function markClean(){dirty=false;$('#change-state').dataset.state='saved';$('#change-state').textContent='All changes saved / تبدیلیاں محفوظ ہیں';$('#save-state').textContent=stamp?'Saved: '+new Date(stamp).toLocaleString():'Not published yet';}
function progress(delta){busy+=delta;$('#publish').disabled=busy>0;$('#reload').disabled=busy>0;}
async function task(fn){progress(1);try{return await fn()}catch(e){message(e.message||'Please try again.',true)}finally{progress(-1)}}
function requireAdmin(){if(!allowed)throw Error('Please sign in as Main Admin.');}
function previewUrl(url){return /^https?:/.test(url)?url:'../'+url;}
function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function saveBackup(){download('JSA-content-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({version:1,content},null,2))}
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
 if(window.JSA_ADMIN_UI){window.JSA_ADMIN_UI.renderNav(sections,uiLang,active,id=>{active=id;query='';render();window.JSA_ADMIN_UI.afterNavigate();});return;}
 const nav=$('#sections');nav.replaceChildren();for(const [id,en,ur]of sections)nav.append(button(uiLang==='en'?en:ur,()=>{active=id;query='';render()},active===id?'active':''));$('#admin-language').textContent=uiLang==='en'?'اردو':'English';
}
function render(){renderNav();$('#section-title').textContent=sections.find(s=>s[0]===active)[uiLang==='en'?1:2];const ed=$('#editor');ed.replaceChildren();
 if(active==='overview'){
  const stats=node('div','','stats');for(const [count,label]of [[content.gallery.length,'Properties / پراپرٹیز'],[content.gallery.filter(p=>p.status==='available').length,'Available / دستیاب'],[content.gallery.filter(p=>p.status==='sold').length,'Sold / فروخت شدہ']]){const s=node('div','','stat');s.append(node('span',label),node('strong',String(count)));stats.append(s)}ed.append(stats);
  const c=card('Your next update');c.append(node('p','Properties & gallery mein Add property dabayein, pictures upload karein aur Publish changes se website par dikhayein. Text ke English aur Urdu fields alag hain.'));c.append(button('+ Add your first / next property',addProperty,'primary'));
  const visibility=card('Website controls / ویب سائٹ کنٹرول');visibility.append(node('p','Choose which pages and features visitors can use. Switches keep your existing content; Publish changes applies your choices. / صفحات اور فیچرز کو اپنی مرضی سے آن یا آف کریں، پھر Publish changes دبائیں۔'),button('Manage page & feature switches / کنٹرول کھولیں',()=>{active='controls';render();window.JSA_ADMIN_UI?.afterNavigate();}));
  const h=card('Existing features preserved');h.append(node('p','Firebase memorial totals, personal counters, both recitations, the memorial portrait, Ayat, Hadith, and developer links remain part of the website. Counts are not stored or reset by this dashboard.'));
  const note=node('div','First publish saves the bundled website content. Your gallery starts empty. Admin changes appear when a visitor loads or refreshes a public page.','help');ed.append(note);
 }else if(active==='controls')renderWebsiteControls();
 else if(active==='properties')renderProperties();
 else if(active==='media')renderMedia();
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
 }else if(active==='categories')fieldsCard('Gallery categories',['categories']);
 else if(active==='navigation'){ed.append(node('div','Reorder, rename or hide menu links here. Website controls also hides links to disabled pages and controls the memorial button. / بند صفحات اور یادِ رفتگاں کے بٹن کے لیے Website controls استعمال کریں۔','help'));fieldsCard('Navigation links',['navigation']);}
 else if(active==='appearance')renderAppearance();
 else if(active==='announcement'){ed.append(node('div','Set English and Urdu headline and message. The Show switch is shared with Website controls. Duration is in seconds: a smaller number moves faster.','help'));fieldsCard('Moving announcements',Object.keys(content.announcement),content.announcement,['announcement']);}
 else if(active==='seo'){ed.append(node('div','These settings update browser metadata. WhatsApp previews and search crawlers need static HTML metadata too. Use Backup → Export static SEO file and the included apply-seo.py script before GitHub deployment.','help'));fieldsCard('Basic SEO',Object.keys(content.seo),content.seo,['seo']);}
 else if(active==='labels'){
  const search=node('input','','search');search.placeholder='Search label / عنوان تلاش کریں';search.value=query;search.oninput=()=>{query=search.value;renderLabels()};const bar=node('div','','sticky-search');bar.append(search);ed.append(bar,node('div','','label-fields'));renderLabels();
 }else if(active==='inquiries')renderInquiries();else if(active==='backup')renderBackup();
 window.JSA_ADMIN_UI?.afterRender();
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
function nextRef(){let n=1;const used=new Set(content.gallery.map(p=>p.id));while(used.has('JEA-'+String(n).padStart(3,'0')))n++;return 'JEA-'+String(n).padStart(3,'0')}
function addProperty(){content.gallery.unshift({id:nextRef(),category:content.categories[0]?.id||'plots',caption:bi('New property','نئی پراپرٹی'),alt:bi(),type:bi(),size:bi(),area:bi(),demand:bi(),pricePkr:null,landArea:null,landUnit:'',status:'available',updated:new Date().toISOString().slice(0,10),photos:[]});active='properties';query='';changed();render();}
function validatePropertySearchDrafts(){
 const property=content.gallery.find(p=>Object.keys(propertySearchDrafts.get(p)||{}).length);
 if(property)throw Error('Correct the price or land area for '+property.id+' before publishing. / شائع کرنے سے پہلے قیمت یا رقبہ درست کریں۔');
}
function renderPropertySearchFields(parent,p,index){
 p.pricePkr??=null;p.landArea??=null;if(p.landUnit===undefined)p.landUnit='';
 const draft=propertySearchDrafts.get(p)||{},section=node('section','','property-search-fields'),grid=node('div','','grid'),inputs={},errors={};
 section.append(node('h3','Price & area search / قیمت اور رقبے سے تلاش'),node('p','Enter verified numbers matching the poster. These numbers power search and sorting and replace the old price/size text on the public card. The old text stays saved. Leave unknown values blank. / پوسٹر سے تصدیق شدہ اعداد درج کریں۔ تلاش اور ترتیب انہی سے ہوگی اور کارڈ پر یہی قیمت اور رقبہ دکھے گا۔ پرانی تفصیل محفوظ رہے گی۔ نامعلوم اعداد خالی چھوڑیں۔','note'));
 function feedback(){
  const messages={pricePkr:draft.pricePkr!==undefined?'Enter a positive price, e.g. 2500000. / مثبت قیمت لکھیں، مثلاً 2500000۔':'',landArea:draft.landArea!==undefined?'Enter a positive area, e.g. 2.5. / مثبت رقبہ لکھیں، مثلاً 2.5۔':'',landUnit:''};
  if(!messages.landArea){if(p.landArea!==null&&!p.landUnit)messages.landUnit='Choose the area unit. / رقبے کی اکائی منتخب کریں۔';else if(p.landArea===null&&p.landUnit)messages.landArea='Enter the area or clear its unit. / رقبہ لکھیں یا اکائی خالی کریں۔';}
  for(const key of Object.keys(inputs)){inputs[key].setAttribute('aria-invalid',String(!!messages[key]));inputs[key].setCustomValidity(messages[key]);errors[key].textContent=messages[key];errors[key].hidden=!messages[key];}
 }
 for(const [key,label,example] of [['pricePkr','Total asking price (PKR) / مکمل قیمت (روپے)','2500000'],['landArea','Land area / رقبہ','2.5']]){
  const wrap=node('label',label),input=node('input'),error=node('small','','search-value-error');input.type='text';input.inputMode='decimal';input.dir='ltr';input.autocomplete='off';input.spellcheck=false;input.placeholder=example;input.value=draft[key]??p[key]??'';input.id='property-'+index+'-'+key;error.id=input.id+'-error';input.setAttribute('aria-describedby',error.id);
  input.oninput=()=>{
   const raw=input.value.trim(),digits=raw.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-0x6f0)).replace(/٬/g,',').replace(/٫/g,'.'),number=Number(digits.replace(/,/g,''));
   const valid=/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(digits)&&Number.isFinite(number)&&number>0;
   if(!raw||valid){p[key]=raw?number:null;delete draft[key];p.updated=new Date().toISOString().slice(0,10);}else draft[key]=input.value;
   if(Object.keys(draft).length)propertySearchDrafts.set(p,draft);else propertySearchDrafts.delete(p);
   changed();feedback();
  };
  inputs[key]=input;errors[key]=error;wrap.append(input,error);grid.append(wrap);
 }
 const unitLabel=node('label','Area unit / رقبے کی اکائی'),unit=node('select'),unitError=node('small','','search-value-error');
 for(const [value,label] of [['','Not set / مقرر نہیں'],['acre','Acre / ایکڑ'],['kanal','Kanal / کنال'],['marla','Marla / مرلہ'],['sqft','Square feet / مربع فٹ'],['sqm','Square metres / مربع میٹر']]){const option=node('option',label);option.value=value;unit.append(option)}
 unit.id='property-'+index+'-landUnit';unitError.id=unit.id+'-error';unit.setAttribute('aria-describedby',unitError.id);unit.value=p.landUnit;unit.onchange=()=>{p.landUnit=unit.value;p.updated=new Date().toISOString().slice(0,10);changed();feedback()};inputs.landUnit=unit;errors.landUnit=unitError;unitLabel.append(unit,unitError);grid.append(unitLabel);
 section.append(grid,node('p','Use the total price in rupees, not a per-acre rate. Area search compares the same unit; no land-unit conversion is assumed. Enter both area and unit, or leave both blank. / مکمل قیمت روپے میں لکھیں، فی ایکڑ ریٹ نہیں۔ رقبے کی تلاش اسی اکائی میں ہوگی؛ اکائیاں خود تبدیل نہیں ہوں گی۔ رقبہ اور اکائی دونوں لکھیں یا دونوں خالی چھوڑیں۔','note'));parent.append(section);feedback();
}
function renderProperties(){const ed=$('#editor'),tools=node('div','','toolbar sticky-search'),search=node('input','','search');search.placeholder='Search reference or title / تلاش کریں';search.value=query;search.oninput=()=>{query=search.value;renderPropertyList()};tools.append(button('+ Add property',addProperty,'primary'),search);ed.append(tools,node('div','','property-list'));renderPropertyList();}
function renderPropertyList(){const box=$('.property-list');box.replaceChildren();if(!content.gallery.length){const empty=node('div','','empty');empty.append(node('h2','Your gallery is ready.'),node('p','Add your first property with a poster or real photographs.'));box.append(empty);return;}
 content.gallery.forEach((p,index)=>{if(!(p.id+' '+p.caption?.en+' '+p.caption?.ur).toLowerCase().includes(query.toLowerCase()))return;const c=node('details','','card');c.open=index===0;const summary=node('summary',p.id+' · '+(p.caption?.en||p.caption?.ur||'Property')+' · '+p.status);c.append(summary);const fields=node('div');c.append(fields);for(const k of ['id','caption','alt','type','size','area','demand','updated']){p[k]??=k==='updated'?'':bi();field(fields,p,k,['gallery']);}
 renderPropertySearchFields(fields,p,index);
 field(fields,p,'category',['gallery'],{choices:content.categories.map(x=>({value:x.id,label:x.name.en+' / '+x.name.ur}))});field(fields,p,'status',['gallery'],{choices:[{value:'available',label:'Available / دستیاب'},{value:'sold',label:'Sold / فروخت شدہ'}]});
 if(!Array.isArray(p.photos))p.photos=p.src?[p.src]:[];
 const photos=node('div','','photo-list');const draw=()=>{photos.replaceChildren();p.photos.forEach((photo,i)=>{const tile=node('div','','photo-item'),img=node('img');img.loading='lazy';img.decoding='async';img.src=previewUrl(typeof photo==='string'?photo:photo.src);img.alt=p.caption.en||'Property';const replace=node('input');replace.type='file';replace.accept='image/jpeg,image/png,image/webp';replace.setAttribute('aria-label','Replace photo '+(i+1));replace.onchange=()=>task(async()=>{const file=replace.files[0];if(!file)return;replace.disabled=true;try{const previous=typeof p.photos[i]==='string'?p.photos[i]:p.photos[i].src;const url=await uploadImage(file);if(!p.photos[i]||(typeof p.photos[i]==='string'?p.photos[i]:p.photos[i].src)!==previous)throw Error('Photo changed. Please try again.');p.photos[i]=url;if(previous&&previous!==url)replacedImages.add(previous);changed();draw();message('Replacement uploaded. Publish to update the website.');}finally{replace.disabled=false}});tile.append(img,replace,button('Cover',()=>{p.photos.unshift(p.photos.splice(i,1)[0]);changed();draw()}),button('Remove',()=>{p.photos.splice(i,1);changed();draw()},'danger'));photos.append(tile)})};draw();c.append(node('h3','Poster & pictures / پوسٹر اور تصاویر'),photos);
 const existing=node('input');existing.placeholder='Paste an existing image link (optional)';existing.setAttribute('aria-label','Existing property image link');c.append(existing,button('Add image link',()=>{const url=existing.value.trim();if(!url||!M.safeUrl(url,'image')){message('Enter a valid HTTPS image link or assets/images/ path.',true);return}p.photos.push(url);existing.value='';changed();draw()}));
 const upload=node('input');upload.type='file';upload.multiple=true;upload.accept='image/jpeg,image/png,image/webp';upload.setAttribute('aria-label','Add property images');upload.onchange=()=>task(async()=>{const files=[...upload.files];upload.disabled=true;try{for(const f of files){const url=await uploadImage(f);p.photos.push(url);changed();draw();}message('Photos uploaded. Publish changes to update the gallery.')}finally{upload.disabled=false;upload.value=''}});c.append(upload,node('p','JPG, PNG or WebP. Put the poster first (Cover) to show it in search results. Visitors can open it and use its WhatsApp button. / پوسٹر کو Cover بنائیں تاکہ نتائج میں پہلے نظر آئے۔ اسے کھول کر نیچے واٹس ایپ بٹن استعمال کیا جا سکتا ہے۔','note'));
 const actions=node('div','','actions');actions.append(button('Move up',()=>{if(index){[content.gallery[index-1],content.gallery[index]]=[p,content.gallery[index-1]];changed();render()}}),button('Move down',()=>{if(index<content.gallery.length-1){[content.gallery[index+1],content.gallery[index]]=[p,content.gallery[index+1]];changed();render()}}),button('Delete property',()=>{if(confirm('Remove '+p.id+' from the website? Images will stay in Image library.')){content.gallery.splice(index,1);changed();render()}},'danger'));c.append(actions);box.append(c);});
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
async function cleanReplacedImages(savedStamp){let deleted=0,kept=0,failed=0;for(const url of [...replacedImages]){const path=storagePath(url);if(!path){replacedImages.delete(url);kept++;continue}try{const remote=await freshPublished();if(!remote||remote.updated_at!==savedStamp||referenced(url,content,remote.content,window.SITE_CONTENT)){kept++;continue}const result=await client.storage.from(cfg.bucket).remove([path]);if(result.error){failed++;continue}replacedImages.delete(url);deleted++}catch(e){failed++}}return {deleted,kept,failed}}
async function renderMedia(){const panel=card('Image library'),note=node('p','Only website images belong here. Public images can be viewed by anyone with their link. Removing a property does not delete its files.');panel.append(note);
 const bundled=window.JSA_MEDIA?.collectBundledImages(content)||[];
 const online=node('div','','collection-item');online.append(node('h3','Manage existing pictures online / تصاویر آن لائن مینیج کریں'),node('p',bundled.length?bundled.length+' currently used image(s) still have repository file links. Prepare optimized copies in Supabase, review, then Publish changes. Unused folder files are not copied.':'All currently used image links are already online. Use the upload fields to replace a logo, portrait, banner or poster.'));
 if(bundled.length){const prepare=button('Prepare online copies / آن لائن کاپیاں تیار کریں',()=>task(async()=>{prepare.disabled=true;try{await prepareOnlineImages()}finally{if(prepare.isConnected)prepare.disabled=false}}),'primary');online.append(prepare)}panel.append(online);
const upload=node('input');upload.type='file';upload.multiple=true;upload.accept='image/jpeg,image/png,image/webp';upload.onchange=()=>task(async()=>{upload.disabled=true;try{for(const file of upload.files)await uploadImage(file);render()}finally{upload.disabled=false}});panel.append(upload);const grid=node('div','','media-grid');panel.append(grid);await task(async()=>{requireAdmin();const all=[];for(let offset=0;;offset+=100){const {data,error}=await client.storage.from(cfg.bucket).list('images',{limit:100,offset,sortBy:{column:'name',order:'asc'}});if(error)throw error;all.push(...data.filter(x=>x.id));if(data.length<100)break;}
 if(!panel.isConnected)return;const candidates=all.filter(file=>{const u=client.storage.from(cfg.bucket).getPublicUrl('images/'+file.name).data.publicUrl;return storagePath(u)&&!referenced(u,content,window.SITE_CONTENT)});const cleanup=button('Review unused images / غیر استعمال شدہ تصاویر',()=>{const view=node('div','','collection-item');view.append(node('h3','Review unused images'),node('p','These images do not appear in this editor or the bundled website content. They could still be used in another website, a shared link, or an old backup. Review each image and use its Delete button below.'));const names=candidates.map(f=>f.name);view.append(node('p',names.length?names.length+' possible unused image(s): '+names.join(', '):'No possible unused images found.'));panel.insertBefore(view,grid);cleanup.disabled=true});panel.insertBefore(cleanup,grid);if(!all.length){grid.append(node('p','No uploaded images yet.'));return;}note.textContent+=' '+all.length+' files; '+(all.reduce((n,x)=>n+(Number(x.metadata?.size)||0),0)/1024/1024).toFixed(1)+' MB in this image folder.';
 for(const file of all){const path='images/'+file.name,url=client.storage.from(cfg.bucket).getPublicUrl(path).data.publicUrl,item=node('div','','card'),im=node('img');im.src=url;im.alt='Uploaded image';im.loading='lazy';item.append(im,node('p',file.name),button('Copy link',()=>task(async()=>{await navigator.clipboard.writeText(url);message('Image link copied.')})),button('Delete',()=>task(async()=>{const {data,error}=await client.from('jsa_content').select('content').eq('id','website').maybeSingle();if(error)throw error;if(referenced(url,content,data?.content,window.SITE_CONTENT))throw Error('This image is used by website content. Remove its references and publish first.');if(!confirm('Permanently delete this unused image?'))return;const result=await client.storage.from(cfg.bucket).remove([path]);if(result.error)throw result.error;item.remove();message('Image deleted.')}),'danger'));grid.append(item)}
 });}
function renderBackup(){
 const reset=card('Reset options / ری سیٹ');
 reset.append(node('p','Changes are prepared in the editor first. Review them, download a backup, and publish only when ready. Firebase counters and uploaded images are not reset.'));
 reset.append(button('1. Review unused images',()=>{active='media';render()}));
 reset.append(button('2. Reset gallery',()=>{if(!content.gallery.length){message('Gallery is already empty.');return}if(!confirm('Gallery reset will remove '+content.gallery.length+' property listing(s) from the editor. No image files will be deleted. Download backup first if needed. Continue?'))return;if(prompt('Type GALLERY to confirm:')!=='GALLERY'){message('Gallery reset cancelled.');return}content.gallery=[];replacedImages.clear();changed();message('Gallery reset prepared. Review Properties & gallery, then Publish changes.');render()},'danger'));
 reset.append(node('p','3. Website reset: choose your saved content backup below. Current memorial and developer content will be kept. This does not restore deleted images.'));
 const restore=node('input');restore.type='file';restore.accept='.json,application/json';restore.setAttribute('aria-label','Choose backup for website reset');reset.append(restore,button('3. Prepare website reset',()=>task(async()=>{if(!restore.files[0])throw Error('First choose a JSA content backup JSON file.');const raw=JSON.parse(await restore.files[0].text());const next=M.validate(M.normalize(raw.content||raw));next.remembrance=clone(content.remembrance);next.memorial=clone(content.memorial);next.developer=clone(content.developer);M.validate(next);if(!confirm('Restore website content from selected backup? Gallery, text and settings can change. Current memorial and developer settings stay. No images, Firebase counters or private notes will be deleted. Download a current backup first.'))return;if(prompt('Type RESET to confirm:')!=='RESET'){message('Website reset cancelled.');return}content=next;replacedImages.clear();changed();render();message('Website reset prepared. Review and Publish changes to apply.')}),'danger'));
 const c=card('Keep a copy of your content');c.append(node('p','JSON backup includes public content only. Images, private inquiry notes and Firebase counters are separate. Keep original images on your computer too.'),button('Download content backup',saveBackup));const d=card('Restore public content');d.append(node('p','Choose a JSON backup, review it, then Publish changes. This does not restore deleted images.'));const file=node('input');file.type='file';file.accept='.json,application/json';file.onchange=()=>task(async()=>{if(!file.files[0])return;const raw=JSON.parse(await file.files[0].text());const next=M.validate(M.normalize(raw.content||raw));if(confirm('Load this backup into the editor? Current unsaved edits will be replaced.')){content=next;changed();render();message('Backup loaded. Review and publish when ready.')}});d.append(file);
 const snapshot=card('Content export & static SEO');snapshot.append(node('p','Export site-content.js to keep an optional copy for the admin setup. Public pages use the current published Supabase record; if it cannot load, visitors see a retry button instead of an old copy. For share previews export the SEO JSON, then run the included apply-seo.py script locally and upload its changed HTML files.'));
 snapshot.append(button('Export site-content.js',()=>download('site-content.js','window.SITE_CONTENT = '+JSON.stringify(content,null,2)+';\n','text/javascript')),button('Export static SEO file',()=>download('jsa-seo.json',JSON.stringify(content.seo,null,2))));
}
async function renderInquiries(){const c=card('Private enquiry notes');c.append(node('p','Manually record enquiries received by phone or WhatsApp. This does not read your messages or calls. Notes save separately from public content.'));let notes=[];const list=node('div');c.append(list);const add=button('+ Add enquiry note',()=>editNote());c.insertBefore(add,list);await task(async()=>{requireAdmin();const {data,error}=await client.from('jsa_inquiries').select('*').order('created_at',{ascending:false}).limit(200);if(error){throw Error('Private notes are not set up yet. Run ADMIN-SETUP.sql from the download in Supabase SQL Editor. '+error.message)}notes=data;draw()});
 function draw(){list.replaceChildren();if(!notes.length)list.append(node('p','No enquiry notes yet.'));for(const row of notes){const box=node('div','','collection-item');box.append(node('strong',row.name||'Enquiry'),node('p',[row.phone,row.reference,row.status].filter(Boolean).join(' · ')),node('p',row.notes||''),button('Edit',()=>editNote(row)),button('Delete',()=>task(async()=>{if(!confirm('Delete this private enquiry note?'))return;const {error}=await client.from('jsa_inquiries').delete().eq('id',row.id);if(error)throw error;notes=notes.filter(x=>x.id!==row.id);draw()}),'danger'));list.append(box)}if(notes.length===200)list.append(node('p','Showing the latest 200 notes. Export retrieves all notes.'));list.append(button('Export all private notes',()=>task(async()=>{const out=[];for(let start=0;;start+=500){const {data,error}=await client.from('jsa_inquiries').select('*').order('created_at').range(start,start+499);if(error)throw error;out.push(...data);if(data.length<500)break;}download('JSA-private-inquiries.json',JSON.stringify(out,null,2))})));}
 function editNote(row){const edit=node('div','','collection-item');const value=row?clone(row):{name:'',phone:'',reference:'',status:'new',notes:''};const inputs={};for(const k of ['name','phone','reference','status','notes']){const label=node('label',k),i=node(k==='notes'?'textarea':k==='status'?'select':'input');if(k==='status')for(const v of ['new','contacted','closed']){const o=node('option',v);o.value=v;i.append(o)}i.value=value[k]||'';inputs[k]=i;label.append(i);edit.append(label)}const save=button('Save private note',()=>task(async()=>{save.disabled=true;try{const data=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]));if(!data.name.trim())throw Error('Enter a customer name.');const result=row?await client.from('jsa_inquiries').update(data).eq('id',row.id).select().single():await client.from('jsa_inquiries').insert(data).select().single();if(result.error)throw result.error;if(row)notes=notes.map(n=>n.id===row.id?result.data:n);else notes.unshift(result.data);edit.remove();draw();message('Private note saved.')}finally{save.disabled=false}}),'primary');edit.append(save,button('Cancel',()=>edit.remove()));c.insertBefore(edit,list);inputs.name.focus();}
}
async function loadContent(){requireAdmin();const {data,error}=await client.from('jsa_content').select('content,updated_at').eq('id','website').maybeSingle();if(error)throw error;content=data?M.validate(M.normalize(data.content)):M.normalize(window.SITE_CONTENT);stamp=data?.updated_at||null;if(data)window.JSA_BRANDING?.applyPublished(data.content);markClean();render();}
async function publish(){requireAdmin();validatePropertySearchDrafts();M.validate(content);const payload={id:'website',content:clone(content),updated_at:new Date().toISOString()};let result;if(stamp)result=await client.from('jsa_content').update(payload).eq('id','website').eq('updated_at',stamp).select('updated_at');else result=await client.from('jsa_content').insert(payload).select('updated_at');if(result.error)throw result.error;if(result.data.length!==1)throw Error('Another tab changed the website. Download a backup of your edits, then Reload before publishing.');stamp=result.data[0].updated_at;window.JSA_BRANDING?.applyPublished(payload.content);let cleaning={deleted:0,kept:0,failed:0};if(replacedImages.size)cleaning=await cleanReplacedImages(stamp);if(JSON.stringify(content)===JSON.stringify(payload.content)){markClean();message('Published. '+cleaning.deleted+' replaced image(s) removed; '+(cleaning.kept+cleaning.failed)+' kept or pending. Check Image library for details.');}else{changed();message('Saved the submitted version. New edits are still unsaved.');}}
async function enter(){const {data,error}=await client.auth.getUser();if(error)throw error;if(data.user?.id!==cfg.adminId){await client.auth.signOut();throw Error('This account is not the Main Admin.');}allowed=true;$('#login-panel').hidden=true;$('#workspace').hidden=false;$('#logout').hidden=false;window.JSA_ADMIN_UI?.setAuthenticated(true);await loadContent();}
function locked(){allowed=false;content=M.normalize(window.SITE_CONTENT);stamp=null;dirty=false;replacedImages.clear();$('#editor').replaceChildren();$('#workspace').hidden=true;$('#logout').hidden=true;$('#login-panel').hidden=false;window.JSA_ADMIN_UI?.setAuthenticated(false);window.JSA_BRANDING?.refresh();}
$('#login-form').onsubmit=e=>{e.preventDefault();task(async()=>{if(!client)throw Error('Admin files did not load. Refresh or check the SDK file.');$('#login-button').disabled=true;try{const {error}=await client.auth.signInWithPassword({email:$('#email').value.trim(),password:$('#password').value});$('#password').value='';if(error)throw error;await enter();}finally{$('#login-button').disabled=false}})};
$('#logout').onclick=()=>task(async()=>{if(dirty&&!confirm('Sign out and discard unsaved changes?'))return;const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;locked()});
$('#publish').onclick=()=>task(publish);$('#export').onclick=saveBackup;$('#reload').onclick=()=>{if(!dirty||confirm('Discard unsaved edits and load saved website content?'))task(loadContent)};
const adminFont=$('#admin-font'),adminSize=$('#admin-size');
function applyAdminFont(){document.documentElement.dataset.adminFont=adminFont.value;document.documentElement.style.setProperty('--admin-font-size',adminSize.value+'px');try{localStorage.setItem('jsa-admin-font',adminFont.value);localStorage.setItem('jsa-admin-size',adminSize.value)}catch(e){}}
try{adminFont.value=localStorage.getItem('jsa-admin-font')||'modern';adminSize.value=localStorage.getItem('jsa-admin-size')||'15'}catch(e){}if(!adminFont.value)adminFont.value='modern';if(!adminSize.value)adminSize.value='15';adminFont.onchange=applyAdminFont;adminSize.onchange=applyAdminFont;applyAdminFont();
const themeButton=$('#admin-theme');
function applyAdminTheme(mode){document.documentElement.dataset.adminTheme=mode;if(window.JSA_ADMIN_UI)window.JSA_ADMIN_UI.updateTheme(mode,uiLang);else themeButton.textContent=mode==='dark'?'Light mode':'Dark mode';themeButton.setAttribute('aria-pressed',String(mode==='dark'));}
try{applyAdminTheme(localStorage.getItem('jsa-admin-theme')||'light')}catch(e){applyAdminTheme('light')}
themeButton.onclick=()=>{const mode=document.documentElement.dataset.adminTheme==='dark'?'light':'dark';applyAdminTheme(mode);try{localStorage.setItem('jsa-admin-theme',mode)}catch(e){}};
$('#admin-language').onclick=()=>{uiLang=uiLang==='en'?'ur':'en';document.documentElement.lang=uiLang;document.documentElement.dir=uiLang==='ur'?'rtl':'ltr';if(allowed)render();else if(window.JSA_ADMIN_UI)window.JSA_ADMIN_UI.syncLanguage(uiLang);else $('#admin-language').textContent=uiLang==='en'?'اردو':'English'};
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
try{if(!window.supabase)throw Error('SDK file missing: assets/vendor/supabase.js');client=window.supabase.createClient(cfg.url,cfg.key,{auth:{storage:window.sessionStorage,storageKey:'jsa-admin-session',detectSessionInUrl:false}});client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')locked()});client.auth.getSession().then(({data})=>{if(data.session)task(enter)}).catch(e=>message(e.message,true));}catch(e){message(e.message,true)}
})();
