'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const archive=require('../assets/js/archive-tools.js');
test('content and image bytes round-trip in a standard stored ZIP',async()=>{
 const manifest=JSON.stringify({name:'جوئیہ اسٹیٹ ایڈوائزر',version:1}),pixels=new Uint8Array([0,1,2,3,255,99]);
 const zip=await archive.create([{path:'manifest.json',blob:new Blob([manifest])},{path:'images/00001.webp',blob:new Blob([pixels])}]);
 const files=await archive.open(zip);assert.equal(files.size,2);
 assert.equal(await (await files.get('manifest.json').read()).text(),manifest);
 assert.deepEqual(new Uint8Array(await (await files.get('images/00001.webp').read()).arrayBuffer()),pixels);
});
test('CRC corruption is detected before a restored file is returned',async()=>{
 const zip=await archive.create([{path:'manifest.json',blob:new Blob(['hello'])}]);
 const bytes=new Uint8Array(await zip.arrayBuffer());bytes[30+'manifest.json'.length]^=1;
 const files=await archive.open(new Blob([bytes]));await assert.rejects(files.get('manifest.json').read(),/checksum/);
});
test('unsafe paths, duplicate files and unsupported compression cannot be restored',async()=>{
 for(const path of ['../escape','/absolute','images/../x','C:/x','a\\b','images//a'])await assert.rejects(archive.create([{path,blob:new Blob(['x'])}]),/Invalid/);
 await assert.rejects(archive.create([{path:'x',blob:new Blob(['x'])},{path:'x',blob:new Blob(['y'])}]),/duplicate/);
 const zip=await archive.create([{path:'manifest.json',blob:new Blob(['{}'])}]);const bytes=new Uint8Array(await zip.arrayBuffer());
 const view=new DataView(bytes.buffer);let central=0;
 for(let i=0;i<bytes.length-4;i++)if(view.getUint32(i,true)===0x02014b50){central=i;break;}
 view.setUint16(central+10,8,true);await assert.rejects(archive.open(new Blob([bytes])),/unmodified/);
});
test('truncated ZIP and conflicting local headers fail closed',async()=>{
 const zip=await archive.create([{path:'manifest.json',blob:new Blob(['{}'])}]);
 await assert.rejects(archive.open(zip.slice(0,zip.size-1)),/directory|archive/i);
 const bytes=new Uint8Array(await zip.arrayBuffer());bytes[30]=120;
 await assert.rejects(archive.open(new Blob([bytes])),/names disagree/);
});
test('CRC-32 matches the standard check vector',()=>assert.equal(archive.crc32(new TextEncoder().encode('123456789')),0xcbf43926));
