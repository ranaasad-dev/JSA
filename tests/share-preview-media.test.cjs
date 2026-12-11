'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/media-tools.js'),'utf8');

function setup({width=900,height=1200,contextMissing=false,encoded={type:'image/jpeg',size:64000},encodeError=false}={}){
 const events={decoded:0,closed:0,draws:[],fills:[]};
 const bitmap={width,height,close(){events.closed++;}};
 const paint={fillStyle:'',fillRect(...args){events.fills.push({args,colour:this.fillStyle});},drawImage(...args){events.draws.push(args);}};
 const canvas={width:0,height:0,getContext(type,options){events.context={type,options};return contextMissing?null:paint;},toBlob(callback,type,quality){events.encoded={width:this.width,height:this.height,type,quality};if(encodeError)throw Error('Encoding failed');callback(encoded);}};
 const x={window:{},console,URL,document:{createElement(type){assert.equal(type,'canvas');return canvas;}},createImageBitmap:async()=>{events.decoded++;return bitmap;}};
 vm.createContext(x);vm.runInContext(source,x);
 return {media:x.window.JSA_MEDIA,events,canvas,bitmap};
}
const input=()=>({type:'image/png',size:204800,name:'original-poster.png'});

for(const [name,width,height,expected]of [
 ['portrait',900,1200,[363,0,473,630]],
 ['landscape',2000,800,[0,75,1200,480]],
 ['square',1000,1000,[285,0,630,630]]
])test('share '+name+' poster remains whole inside a 1200x630 JPG',async()=>{
 const {media,events,bitmap,canvas}=setup({width,height});const file=input(),before=JSON.stringify(file);
 const result=await media.prepareShareImage(file);
 assert.equal(result.extension,'jpg');assert.equal(result.blob.type,'image/jpeg');assert.equal(result.width,1200);assert.equal(result.height,630);
 assert.equal(events.draws.length,1);assert.equal(events.draws[0][0],bitmap);assert.deepEqual(events.draws[0].slice(1),expected,'5-argument drawImage contains the entire source; no source crop rectangle');
 assert.deepEqual(events.fills,[{args:[0,0,1200,630],colour:'#f6f3ec'}]);assert.equal(events.context.options.alpha,false);
 assert.deepEqual(events.encoded,{width:1200,height:630,type:'image/jpeg',quality:.88});
 assert.equal(events.closed,1);assert.equal(canvas.width,1);assert.equal(canvas.height,1);assert.equal(JSON.stringify(file),before);
});

test('invalid input types and oversized or empty files fail before decoding',async()=>{
 const {media,events}=setup();
 for(const file of [null,{type:'image/svg+xml',size:100},{type:'image/gif',size:100},{type:'image/png',size:0},{type:'image/jpeg',size:21*1024*1024},{type:'image/png',size:Infinity}])await assert.rejects(media.prepareShareImage(file));
 assert.equal(events.decoded,0);
});

test('unsupported image decoding fails without making an unusable preview',async()=>{
 const x={window:{},document:{createElement(){}},console};vm.createContext(x);vm.runInContext(source,x);
 await assert.rejects(x.window.JSA_MEDIA.prepareShareImage(input()),/unavailable/);
});

test('invalid decoded dimensions release bitmap before rejecting',async()=>{
 for(const dims of [{width:0,height:10},{width:10.5,height:20},{width:10000,height:10000}]){
  const {media,events}=setup(dims);await assert.rejects(media.prepareShareImage(input()),/32 million/);assert.equal(events.closed,1);assert.equal(events.draws.length,0);
 }
});

test('canvas or JPEG encoding failures clean up and never return a false success',async()=>{
 for(const config of [{contextMissing:true},{encodeError:true},{encoded:null},{encoded:{type:'image/png',size:100}},{encoded:{type:'image/jpeg',size:0}},{encoded:{type:'image/jpeg',size:6*1024*1024}}]){
  const {media,events,canvas}=setup(config);await assert.rejects(media.prepareShareImage(input()));assert.equal(events.closed,1);assert.equal(canvas.width,1);assert.equal(canvas.height,1);
 }
});

test('share image remains in the existing media reference scan',()=>{
 const {media}=setup();const url='https://example.test/images/current-preview.jpg';
 const images=media.collectImages({seo:{shareImage:url,shareImageWidth:1200,shareImageHeight:630,shareImageType:'image/jpeg'}});
 assert.equal(images.length,1);assert.equal(images[0].src,url);assert.equal(JSON.stringify(images[0].fields),'[["seo","shareImage"]]');
});
