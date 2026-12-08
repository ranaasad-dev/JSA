'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let JSDOM;try{({JSDOM}=require('jsdom'));}catch(_){}
const archive=require('../assets/js/archive-tools.js');
const root=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0Z8AAAAASUVORK5CYII=','base64');
const imageURL='https://example.test/storage/old.png';
async function fixture({bytes=png,omitImage=false,extra=false}={}){
 const blob=new Blob([bytes],{type:'image/png'});
 const manifest={format:'jsa-content-images',version:1,content:{logo:imageURL,title:'Archived'},images:omitImage?[]:[{source:imageURL,path:'images/00001.png',type:'image/png',size:blob.size,sha256:await archive.sha256(blob)}]};
 const entries=[{path:'manifest.json',blob:new Blob([JSON.stringify(manifest)])}];if(!omitImage)entries.push({path:'images/00001.png',blob});if(extra)entries.push({path:'unexpected.txt',blob:new Blob(['x'])});return archive.create(entries);
}
async function setup(options={}){
 const dom=new JSDOM('<!doctype html><html lang="en"><body><main id="editor"></main></body></html>',{url:'https://example.test/admin/index.html',runScripts:'outside-only'}),w=dom.window;
 w.Blob=Blob;w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;
 let content={logo:imageURL,title:'Current'},allowed=true,restored=null,uploaded=0;const errors=[],tasks=[];
 const controls={get content(){return content;},set content(value){content=value;},get allowed(){return allowed;},set allowed(value){allowed=value;}};
 w.JSA_ARCHIVE={...archive,open:async blob=>{const files=await archive.open(blob);options.afterOpen?.(controls);return files;}};
 w.JSA_MODEL={normalize:value=>JSON.parse(JSON.stringify(value)),validate:value=>value};
 w.createImageBitmap=async()=>({width:1,height:1,close(){}});w.confirm=()=>true;
 w.eval(source('assets/js/media-tools.js'));w.eval(source('admin/backup-tools.js'));
 const client={storage:{from:()=>({upload:async()=>{uploaded++;await options.afterUpload?.(controls);return {error:null};},getPublicUrl:p=>({data:{publicUrl:'https://example.test/storage/'+p}})})}};
 w.JSA_BACKUP_TOOLS.render({container:w.document.querySelector('#editor'),client,config:{bucket:'images'},lang:'en',getContent:()=>content,restoreContent:value=>{restored=value;content=value;},requireAdmin:()=>{if(!allowed)throw Error('Signed out');},message(){},task:fn=>{const task=Promise.resolve().then(fn).catch(error=>errors.push(error));tasks.push(task);return task;}});
 const input=w.document.querySelector('input[type=file]');Object.defineProperty(input,'files',{value:[await fixture(options)],configurable:true});
 return {w,errors,get restored(){return restored;},get uploaded(){return uploaded;},get content(){return content;},run:async()=>{w.document.querySelector('input[type=file]').nextElementSibling.click();await Promise.all(tasks);},close:()=>w.close()};
}
const domtest=(name,fn)=>test(name,{skip:!JSDOM},fn);
domtest('verified archive restore remaps all referenced image URLs without publishing or deleting',async()=>{
 const e=await setup();try{await e.run();assert.equal(e.errors.length,0);assert.equal(e.uploaded,1);assert.equal(e.restored.title,'Archived');assert.notEqual(e.restored.logo,imageURL);assert.match(e.restored.logo,/\/images\/[a-f0-9-]+\.png$/);}finally{e.close();}
});
domtest('restore stops before uploading if newer edits were made during archive validation',async()=>{
 const e=await setup({afterOpen:state=>{state.content.title='Newer edit';}});try{await e.run();assert.equal(e.uploaded,0);assert.equal(e.restored,null);assert.equal(e.content.title,'Newer edit');assert.match(e.errors[0].message,/newer edits were kept/);}finally{e.close();}
});
domtest('restore preserves newer editor changes made during an image upload',async()=>{
 const e=await setup({afterUpload:state=>{state.content.title='Changed during upload';}});try{await e.run();assert.equal(e.uploaded,1);assert.equal(e.restored,null);assert.equal(e.content.title,'Changed during upload');assert.match(e.errors[0].message,/newer edits were kept/);}finally{e.close();}
});
domtest('signing out during upload prevents final editor replacement',async()=>{
 const e=await setup({afterUpload:state=>{state.allowed=false;}});try{await e.run();assert.equal(e.restored,null);assert.equal(e.content.title,'Current');assert.match(e.errors[0].message,/Signed out/);}finally{e.close();}
});
domtest('claimed image MIME cannot smuggle SVG/HTML bytes into image storage',async()=>{
 const e=await setup({bytes:Buffer.from('<svg><script>alert(1)</script></svg>')});try{await e.run();assert.equal(e.uploaded,0);assert.equal(e.restored,null);assert.match(e.errors[0].message,/declared JPG/);}finally{e.close();}
});
domtest('missing image references and unexpected archive files are rejected before writes',async()=>{
 for(const options of [{omitImage:true},{extra:true}]){const e=await setup(options);try{await e.run();assert.equal(e.uploaded,0);assert.equal(e.restored,null);assert.match(e.errors[0].message,/missing one or more|unexpected files/);}finally{e.close();}}
});
