/* Bounded, uncompressed ZIP archives for content and already-compressed images. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.JSA_ARCHIVE=api;})(typeof window!=='undefined'?window:null,function(){
'use strict';
const MAX_BYTES=160*1024*1024, MAX_READ_BYTES=1024*1024*1024, MAX_FILES=2001, MAX_FILE_BYTES=20*1024*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const crcTable=new Uint32Array(256);
for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}
function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function safePath(name){return typeof name==='string'&&name.length<=200&&!/[\\\u0000-\u001f\u007f:]/.test(name)&&!name.startsWith('/')&&name.split('/').every(p=>p&&p!=='.'&&p!=='..')&&/^[a-zA-Z0-9_.\/-]+$/.test(name);}
const header=n=>{const data=new Uint8Array(n);return {data,view:new DataView(data.buffer)};};
async function create(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>MAX_FILES)throw Error('Invalid archive file count.');
 let offset=0,total=0;const files=[],directory=[],names=new Set();
 for(const item of entries){
  if(!safePath(item.path)||names.has(item.path)||!(item.blob instanceof Blob))throw Error('Invalid or duplicate archive file.');
  names.add(item.path);if(item.blob.size>MAX_FILE_BYTES)throw Error('An archive file exceeds 20 MB.');
  total+=item.blob.size;if(total>MAX_BYTES)throw Error('This archive exceeds the 160 MB browser safety limit.');
  const name=encoder.encode(item.path),bytes=new Uint8Array(await item.blob.arrayBuffer()),crc=crc32(bytes);
  const local=header(30);local.view.setUint32(0,0x04034b50,true);local.view.setUint16(4,20,true);local.view.setUint16(6,0x800,true);local.view.setUint16(12,0x21,true);local.view.setUint32(14,crc,true);local.view.setUint32(18,bytes.length,true);local.view.setUint32(22,bytes.length,true);local.view.setUint16(26,name.length,true);
  files.push(local.data,name,item.blob);
  const central=header(46);central.view.setUint32(0,0x02014b50,true);central.view.setUint16(4,20,true);central.view.setUint16(6,20,true);central.view.setUint16(8,0x800,true);central.view.setUint16(14,0x21,true);central.view.setUint32(16,crc,true);central.view.setUint32(20,bytes.length,true);central.view.setUint32(24,bytes.length,true);central.view.setUint16(28,name.length,true);central.view.setUint32(42,offset,true);
  directory.push(central.data,name);offset+=30+name.length+bytes.length;
 }
 const centralSize=directory.reduce((n,x)=>n+x.length,0),end=header(22);
 end.view.setUint32(0,0x06054b50,true);end.view.setUint16(8,entries.length,true);end.view.setUint16(10,entries.length,true);end.view.setUint32(12,centralSize,true);end.view.setUint32(16,offset,true);
 const blob=new Blob([...files,...directory,end.data],{type:'application/zip'});
 if(blob.size>MAX_BYTES)throw Error('Archive exceeds the 160 MB browser safety limit.');return blob;
}
async function open(blob){
 if(!(blob instanceof Blob)||blob.size<22||blob.size>MAX_READ_BYTES)throw Error('Choose a JSA archive smaller than 1 GB.');
 const tailOffset=Math.max(0,blob.size-65557),tail=new Uint8Array(await blob.slice(tailOffset).arrayBuffer()),tv=new DataView(tail.buffer);let pos=-1;
 for(let n=tail.length-22;n>=0;n--)if(tv.getUint32(n,true)===0x06054b50&&n+22+tv.getUint16(n+20,true)===tail.length){pos=n;break;}
 if(pos<0)throw Error('Archive directory is missing.');
 const count=tv.getUint16(pos+10,true),size=tv.getUint32(pos+12,true),start=tv.getUint32(pos+16,true);
 if(tv.getUint16(pos+4,true)||tv.getUint16(pos+6,true)||tv.getUint16(pos+8,true)!==count||!count||count>MAX_FILES||size>2*1024*1024||start+size!==tailOffset+pos)throw Error('Unsupported or oversized archive.');
 const directory=new Uint8Array(await blob.slice(start,start+size).arrayBuffer()),dv=new DataView(directory.buffer),files=new Map();let cursor=0,total=0;const ranges=[];
 for(let i=0;i<count;i++){
  if(cursor+46>size||dv.getUint32(cursor,true)!==0x02014b50)throw Error('Invalid ZIP entry.');
  const flags=dv.getUint16(cursor+8,true),method=dv.getUint16(cursor+10,true),crc=dv.getUint32(cursor+16,true),packed=dv.getUint32(cursor+20,true),length=dv.getUint32(cursor+24,true),nameLen=dv.getUint16(cursor+28,true),extra=dv.getUint16(cursor+30,true),comment=dv.getUint16(cursor+32,true),localOffset=dv.getUint32(cursor+42,true);
  if(cursor+46+nameLen+extra+comment>size||method!==0||(flags&~0x800)||packed!==length||length>MAX_FILE_BYTES)throw Error('Use the original unmodified JSA backup ZIP.');
  const name=decoder.decode(directory.slice(cursor+46,cursor+46+nameLen));
  if(!safePath(name)||files.has(name)||localOffset+30>start)throw Error('Unsafe or duplicate archive path.');
  const lh=new Uint8Array(await blob.slice(localOffset,localOffset+30).arrayBuffer()),lv=new DataView(lh.buffer);
  if(lh.length!==30||lv.getUint32(0,true)!==0x04034b50||lv.getUint16(6,true)!==flags||lv.getUint16(8,true)!==method||lv.getUint32(14,true)!==crc||lv.getUint32(18,true)!==length||lv.getUint32(22,true)!==length)throw Error('Archive headers disagree.');
  const localNameLen=lv.getUint16(26,true),localExtra=lv.getUint16(28,true),dataStart=localOffset+30+localNameLen+localExtra,dataEnd=dataStart+length;
  if(localNameLen!==nameLen||dataEnd>start)throw Error('Archive bounds are invalid.');
  const localName=decoder.decode(new Uint8Array(await blob.slice(localOffset+30,localOffset+30+localNameLen).arrayBuffer()));
  if(localName!==name)throw Error('Archive names disagree.');
  total+=length;if(total>MAX_READ_BYTES)throw Error('Archive expanded size is too large.');
  ranges.push([localOffset,dataEnd]);
  files.set(name,{path:name,size:length,async read(){const data=new Uint8Array(await blob.slice(dataStart,dataEnd).arrayBuffer());if(crc32(data)!==crc)throw Error('Archive checksum failed: '+name);return new Blob([data]);}});
  cursor+=46+nameLen+extra+comment;
 }
 if(cursor!==size)throw Error('Extra archive directory data.');
 ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])throw Error('Overlapping archive entries.');
 return files;
}
async function sha256(blob){if(!globalThis.crypto?.subtle)throw Error('Use an HTTPS page for verified backups.');const b=await globalThis.crypto.subtle.digest('SHA-256',await blob.arrayBuffer());return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
return Object.freeze({create,open,sha256,crc32,safePath,MAX_BYTES,MAX_READ_BYTES,MAX_FILES});
});
