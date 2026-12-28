// PVID 3: ISO BMFF file + a final user extension (uuid). No duplicated MP4.
(function(){
'use strict';
const uuid=Uint8Array.from([0x50,0x56,0x49,0x44,0xec,0x98,0x4c,0x5c,0xa7,0x12,0x1d,0x94,0x87,0xcb,0x30,0x03]);
const MAX=64*1024*1024,txt=new TextEncoder(),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
function crc(bytes){
 let n=-1;for(let i=0;i<bytes.length;i++)n=table[(n^bytes[i])&255]^(n>>>8);return (n^-1)>>>0
}
function check(ok,msg='Invalid PVID structure.'){if(!ok)throw Error(msg)}
function view(b){return new DataView(b.buffer,b.byteOffset,b.byteLength)}
function boxes(b){
 check(b instanceof Uint8Array&&b.length>=24&&b.length<=MAX,'Select a valid file up to 64 MiB.');
 const d=view(b);let offset=0,uuidAt=-1,moov=false,mdat=false,idx=0;
 check(d.getUint32(0)!==0x50564944,'This file uses an older version of PlayFrame. Open it in the previous player.');
 check(d.getUint32(4)===0x66747970,'Choose a PVID 3 file or a hybrid MP4.');
 while(offset<b.length){
  check(++idx<50000&&offset+8<=b.length);
  let n=d.getUint32(offset),id=d.getUint32(offset+4),h=8;
  if(n===1){check(offset+16<=b.length);n=Number(d.getBigUint64(offset+8));h=16}
  check(n>=h&&n<=b.length-offset,'An MP4 box is invalid or missing its size.');
  if(id===0x6d6f6f76)moov=true;if(id===0x6d646174)mdat=true;
  if(id===0x75756964&&n>=h+16&&uuid.every((v,i)=>v===b[offset+h+i])){
   check(h===8&&uuidAt<0&&offset+n===b.length);uuidAt=offset
  }
  offset+=n
 }
 check(moov&&mdat,'The MP4 is missing a moov or mdat box.');return uuidAt
}
function validate(m){
 check(['canvas-worker/1','godot-web/1','godot-web/2'].includes(m?.api)&&m.fps===30,'This package requires a different API or frame rate.');
 check(Number.isInteger(m.frames)&&m.frames>=1&&m.frames<=5400);
 check([m.width,m.height].every(n=>Number.isInteger(n)&&n>=120&&n<=1920)&&m.width*m.height<=2073600);
 check(typeof m.title==='string'&&m.title.trim().length>0&&m.title.length<=48);
 check(typeof m.help==='string'&&m.help.length<=500);
 check(Array.isArray(m.labels)&&m.labels.length===5&&m.labels.every(v=>typeof v==='string'&&v.length<=28));
 check(typeof m.tap==='string'&&['action','up','left','down','right'].includes(m.tap))
}
const safeName=k=>/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,87}$/.test(k);
function parse(bytes){
 const p=boxes(bytes);
 check(p>=0,'This MP4 contains video only. Choose a hybrid file with a PVID 3 game block.');
 check(p+40<=bytes.length);
 const d=view(bytes);
 check(d.getUint32(p+24)===0x50564944&&d.getUint32(p+28)===3,'Unknown PVID version.');
 const len=d.getUint32(p+32);
 check(len>0&&len<=65536&&p+40+len<=bytes.length);
 check(d.getUint32(p+36)===crc(bytes.subarray(p+40)),'The game data is corrupt.');
 const manifest=JSON.parse(decode(bytes.subarray(p+40,p+40+len)));
 validate(manifest);
 check(manifest.videoCRC===crc(bytes.subarray(0,p)),'The video has changed.');
 check(Array.isArray(manifest.files)&&manifest.files.length<=128);
 let pos=p+40+len;const files=Object.create(null);
 for(const f of manifest.files){
  check(typeof f.name==='string'&&safeName(f.name)&&!files[f.name]&&Number.isInteger(f.size)&&f.size>0&&pos+f.size<=bytes.length);
  files[f.name]=bytes.subarray(pos,pos+f.size);pos+=f.size
 }
 check(pos===bytes.length);
 if(manifest.api.startsWith('godot-web/')){
  const shared=manifest.api==='godot-web/2';
  if(shared){
   check(typeof manifest.runtime==='string'&&/^[0-9a-f]{64}$/.test(manifest.runtime),'Invalid runtime reference.');
   check(typeof manifest.godot==='string'&&manifest.godot.length<=128);
   check(Object.keys(files).every(k=>['game.pck'+(manifest.gzip?'.gz':''),'lite.js','loop.mp3'].includes(k)),'Shared runtime packages can only contain game data.');
  }
  const suffix=manifest.gzip?'.gz':'';
  for(const name of shared?['game.pck']:['game.js','game.wasm','game.pck'])check(files[name+suffix]?.length>0,'Missing '+name);
  check(typeof manifest.sync==='boolean'&&typeof manifest.gzip==='boolean');
  if(!shared)check(files['game.js'+suffix].length<=4194304);
  if(files['lite.js'])check(files['lite.js'].length<=2097152);
  return {manifest,files,video:bytes.subarray(0,p),bytes}
 }
 check(files['game.js']?.length<=2097152&&files['data.json']?.length<=4194304);
 const code=decode(files['game.js']),data=JSON.parse(decode(files['data.json']));
 return {manifest,files,code,data,video:bytes.subarray(0,p),bytes}
}
function pack(video,config,files){
 validate(config);
 check(boxes(video)<0,'Use the original video without a game block.');
 const names=Object.keys(files);let total=0;
 const list=names.map(name=>{check(safeName(name)&&files[name] instanceof Uint8Array);total+=files[name].length;return {name,size:files[name].length}});
 const head=txt.encode(JSON.stringify({...config,videoCRC:crc(video),files:list}));
 const p=video.length,n=40+head.length+total;check(n+p<=MAX,'Reduce the package size to 64 MiB or less.');
 const b=new Uint8Array(p+n),d=view(b);
 b.set(video);d.setUint32(p,n);b.set(txt.encode('uuid'),p+4);b.set(uuid,p+8);b.set(txt.encode('PVID'),p+24);
 d.setUint32(p+28,3);d.setUint32(p+32,head.length);b.set(head,p+40);
 let off=p+40+head.length;for(const k of names){b.set(files[k],off);off+=files[k].length}
 d.setUint32(p+36,crc(b.subarray(p+40)));parse(b);return b
}
function lite(cartridge){
 const {manifest:m,files,video}=cartridge;
 if(!m.api.startsWith('godot-web/')||!files['lite.js'])return null;
 const data={'game.js':files['lite.js'],'data.json':txt.encode('{}')};
 if(files['loop.mp3'])data['loop.mp3']=files['loop.mp3'];
 return pack(video,{api:'canvas-worker/1',lite:true,sync:m.sync,title:m.title,width:m.width,height:m.height,
  fps:30,frames:m.frames,help:m.help,tap:'action',labels:['','','Swim up','','Action']},data)
}
// PFR1 = magic, big-endian JSON length, directory and binary streams.
const runtimeNames=['game.js.gz','game.wasm.gz','game.audio.worklet.js.gz','game.audio.position.worklet.js.gz','Godot-LICENSE.txt','Godot-COPYRIGHT.txt.gz'];
function readRuntime(bytes,version){
 check(bytes instanceof Uint8Array&&bytes.length>=12&&bytes.length<=MAX,'Invalid runtime size.');
 const d=view(bytes),len=d.getUint32(4);
 check(d.getUint32(0)===0x50465231&&len>0&&len<=4096&&8+len<bytes.length,'Invalid runtime header.');
 const head=JSON.parse(decode(bytes.subarray(8,8+len)));
 check(head.version===version&&Array.isArray(head.files)&&head.files.length<=runtimeNames.length,'Incompatible runtime version.');
 const files=Object.create(null);let pos=8+len;
 for(const f of head.files){
  check(runtimeNames.includes(f.name)&&!files[f.name]&&Number.isInteger(f.size)&&f.size>0&&pos+f.size<=bytes.length,'Invalid runtime asset.');
  files[f.name]=bytes.subarray(pos,pos+f.size);pos+=f.size
 }
 check(pos===bytes.length&&files['game.js.gz']&&files['game.wasm.gz'],'Incomplete runtime.');
 return files
}
globalThis.PVID={parse,pack,lite,MAX,readRuntime,runtimeNames};
})();
