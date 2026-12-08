/* Export/restore editor content and its referenced image bytes. Publishing stays explicit. */
(()=>{'use strict';
const M=()=>window.JSA_MODEL,media=()=>window.JSA_MEDIA,archive=()=>window.JSA_ARCHIVE;
const clone=v=>JSON.parse(JSON.stringify(v));
const MAX_MANIFEST_BYTES=5*1024*1024;
function save(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
async function checkRasterSignature(blob,type){
 const b=new Uint8Array(await blob.slice(0,12).arrayBuffer());
 const jpeg=b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255;
 const png=b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
 const webp=b.length>=12&&[82,73,70,70].every((v,i)=>b[i]===v)&&[87,69,66,80].every((v,i)=>b[i+8]===v);
 if(!(type==='image/jpeg'&&jpeg||type==='image/png'&&png||type==='image/webp'&&webp))throw Error('An image does not match its declared JPG, PNG or WebP format.');
}
async function fetchImage(src){
 const safe=media().localImagePath(src);if(!safe&&!media().collectImages({logo:src}).length)throw Error('Unsupported image URL.');
 const url=safe?new URL('../'+safe,location.href).href:src;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const response=await fetch(url,{signal:controller.signal,credentials:'omit',cache:'no-store'});if(!response.ok)throw Error('An image could not be downloaded.');const blob=await response.blob();if(!['image/jpeg','image/png','image/webp'].includes(blob.type)||blob.size>5*1024*1024||!blob.size)throw Error('An image is not a supported JPG, PNG or WebP up to 5 MB.');await checkRasterSignature(blob,blob.type);return blob;}finally{clearTimeout(timer);}
}
function render({container,client,config,getContent,restoreContent,requireAdmin,message,task,lang}){
 const language=()=>typeof lang==='function'?lang():lang||document.documentElement.lang;
 const tr=(en,ur)=>language()==='ur'?ur:en;
 const box=el('section');box.className='card archive-tools';
 box.append(el('h2',tr('Content + image archive','مواد اور تصاویر کا مکمل بیک اپ')),
 el('p',tr('Includes the current editor content and every referenced image, including advertisements and profile albums. Private reviews, reports, enquiry notes, Firebase counters and unfinished local drafts are separate.','موجودہ ایڈیٹر کا مواد اور تمام منسلک تصاویر، اشتہارات اور پروفائل البمز شامل ہیں۔ نجی آرا، رپورٹس، انکوائری نوٹس، دعا کے کاؤنٹر اور نامکمل مقامی مسودے الگ ہیں۔')));
 const status=el('p');status.setAttribute('role','status');
 const actions=el('div');actions.className='actions';
 const download=el('button',tr('Download content + images ZIP','مواد اور تصاویر کی ZIP ڈاؤن لوڈ کریں'));download.type='button';download.className='primary';
 const input=el('input');input.type='file';input.accept='.zip,application/zip';input.setAttribute('aria-label',tr('Choose a JSA content and images archive','مواد اور تصاویر کی JSA ZIP منتخب کریں'));
 const restore=el('button',tr('Check and restore archive','بیک اپ چیک کریں اور بحال کریں'));restore.type='button';
 let busy=false;
 const run=async work=>{if(busy)return;busy=true;download.disabled=restore.disabled=input.disabled=true;try{await work();}finally{busy=false;download.disabled=restore.disabled=input.disabled=false;}};
 download.onclick=()=>task(()=>run(async()=>{
  requireAdmin();if(!archive()||!media())throw Error('Backup tools did not load. Refresh this page.');
  const content=M().validate(M().normalize(clone(getContent()))),references=media().collectImages(content),entries=[],images=[];let total=0;
  if(references.length>2000)throw Error('Too many images for a single browser archive.');
  for(let i=0;i<references.length;i++){
   requireAdmin();
   status.textContent=tr('Saving image ','تصویر محفوظ ہو رہی ہے ')+(i+1)+' / '+references.length;
   const blob=await fetchImage(references[i].src);total+=blob.size;
   if(total>archive().MAX_BYTES-2*1024*1024)throw Error('Archive exceeds the 160 MB browser safety limit. Use the desktop backup script.');
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[blob.type],path='images/'+String(i+1).padStart(5,'0')+'.'+ext;
   images.push({source:references[i].src,path,type:blob.type,size:blob.size,sha256:await archive().sha256(blob)});entries.push({path,blob});
  }
  const manifest=new Blob([JSON.stringify({format:'jsa-content-images',version:1,createdAt:new Date().toISOString(),content,images},null,2)],{type:'application/json'});
  if(manifest.size>MAX_MANIFEST_BYTES)throw Error('The archive content manifest exceeds the supported 5 MB limit.');
  entries.unshift({path:'manifest.json',blob:manifest});
  const zip=await archive().create(entries);requireAdmin();save('JSA-content-images-'+new Date().toISOString().slice(0,10)+'.zip',zip);
  status.textContent=tr('Archive ready: ','بیک اپ تیار: ')+images.length+tr(' images. Keep the ZIP in a safe place.',' تصاویر۔ ZIP محفوظ جگہ رکھیں۔');
 }));
 restore.onclick=()=>task(()=>run(async()=>{
  requireAdmin();if(!input.files[0])throw Error(tr('Choose a JSA content + images ZIP first.','پہلے مواد اور تصاویر کی JSA ZIP منتخب کریں۔'));
  const snapshot=JSON.stringify(getContent());
  function checkCurrent(){
   requireAdmin();
   if(!box.isConnected)throw Error(tr('Restore stopped because you left this screen. Current content was kept.','اس اسکرین سے جانے کی وجہ سے بحالی روک دی گئی۔ موجودہ مواد برقرار ہے۔'));
   if(JSON.stringify(getContent())!==snapshot)throw Error(tr('Restore stopped because the editor changed while the archive was being checked or uploaded. Your newer edits were kept. Any uploaded copies can be checked in Image library.','بیک اپ چیک یا اپ لوڈ ہوتے وقت ایڈیٹر بدل گیا، اس لیے بحالی روک دی گئی۔ نئی تبدیلیاں برقرار ہیں۔ اپ لوڈ شدہ کاپیاں تصاویر کی لائبریری میں دیکھ سکتے ہیں۔'));
  }
  const files=await archive().open(input.files[0]),entry=files.get('manifest.json');if(!entry||entry.size>MAX_MANIFEST_BYTES)throw Error('The archive manifest is missing or too large.');
  const raw=JSON.parse(await (await entry.read()).text());
  if(raw.format!=='jsa-content-images'||raw.version!==1||!Array.isArray(raw.images)||raw.images.length>2000)throw Error('This is not a supported JSA content + images archive.');
  const content=M().validate(M().normalize(raw.content)),sources=new Set(media().collectImages(content).map(x=>x.src)),found=new Set(),paths=new Set();
  if(files.size!==raw.images.length+1)throw Error('The archive contains unexpected files.');
  // Validate every checksum and image before any storage writes.
  for(let i=0;i<raw.images.length;i++){
   const item=raw.images[i],file=files.get(item.path);
   if(!sources.has(item.source)||found.has(item.source)||paths.has(item.path)||!/^images\/[a-z0-9_-]+\.(?:jpg|png|webp)$/i.test(item.path)||!file||file.size!==item.size||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(item.type)||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid image reference in archive.');
   found.add(item.source);paths.add(item.path);status.textContent=tr('Checking image ','تصویر چیک ہو رہی ہے ')+(i+1)+' / '+raw.images.length;
   const blob=await file.read();if(await archive().sha256(blob)!==item.sha256)throw Error('An image failed its SHA-256 check.');await checkRasterSignature(blob,item.type);
   const bitmap=await createImageBitmap(new Blob([blob],{type:item.type}));try{if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>32000000)throw Error('An image is too large to restore safely.');}finally{bitmap.close();}
  }
  if(found.size!==sources.size)throw Error('The archive is missing one or more referenced images.');
  checkCurrent();
  if(!confirm(tr('Upload these archived images and replace the current editor content? Download a current backup first. Nothing is published or deleted automatically.','کیا بیک اپ کی تصاویر اپ لوڈ کر کے ایڈیٹر کا موجودہ مواد بدل دیں؟ پہلے موجودہ بیک اپ محفوظ کریں۔ کچھ خودکار طور پر شائع یا حذف نہیں ہو گا۔')))return;
  const mapping=new Map();
  for(let i=0;i<raw.images.length;i++){
   checkCurrent();const item=raw.images[i],blob=new Blob([await files.get(item.path).read()],{type:item.type});checkCurrent();
   const path='images/'+crypto.randomUUID()+'.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[item.type]);
   status.textContent=tr('Restoring image ','تصویر بحال ہو رہی ہے ')+(i+1)+' / '+raw.images.length;
   const result=await client.storage.from(config.bucket).upload(path,blob,{contentType:item.type,upsert:false,cacheControl:'31536000'});
   if(result.error)throw Error('Image restore stopped. Current content was not replaced. Already uploaded files can be checked in Image library.');
   mapping.set(item.source,client.storage.from(config.bucket).getPublicUrl(path).data.publicUrl);
  }
  checkCurrent();media().replaceImages(content,mapping);M().validate(content);checkCurrent();restoreContent(content);
  message(tr('Archive restored into the editor. Review and Publish changes when ready.','بیک اپ ایڈیٹر میں بحال ہے۔ چیک کرنے کے بعد تبدیلیاں شائع کریں۔'));
 }));
 actions.append(download);box.append(actions,status,el('h3',tr('Restore from a saved archive','محفوظ بیک اپ سے بحال کریں')),input,restore,
 el('small',tr('Browser archives are limited to 160 MB to protect device memory. For larger backups, use scripts/backup-site.py on your computer.','موبائل اور کمپیوٹر کی میموری کے لیے براؤزر بیک اپ کی حد 160 MB ہے۔ بڑے بیک اپ کے لیے کمپیوٹر پر scripts/backup-site.py استعمال کریں۔')));
 container.append(box);
}
window.JSA_BACKUP_TOOLS=Object.freeze({render});
})();
