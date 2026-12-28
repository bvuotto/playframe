// Builds the same versioned engine for any number of compatible projects.
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),crypto=require('node:crypto');
require('./format.js');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function create(manifest,files){
 if(manifest.api!=='godot-web/1')throw Error('Select a Godot package with a bundled runtime.');
 const body=[],entries=[],rest={...files};
 for(const name of PVID.runtimeNames){
  const plain=!manifest.gzip&&name.startsWith('game.');
  const key=plain?name.slice(0,-3):name;
  if(!files[key])continue;
  const payload=plain?z.gzipSync(files[key],{level:9}):files[key];
  entries.push({name,size:payload.length});body.push(payload);delete rest[key]
 }
 const head=Buffer.from(JSON.stringify({version:manifest.godot,files:entries})),prefix=Buffer.alloc(8);
 prefix.write('PFR1');prefix.writeUInt32BE(head.length,4);
 const engine=Buffer.concat([prefix,head,...body]),id=digest(engine);
 PVID.readRuntime(engine,manifest.godot);
 const {videoCRC,files:old,...config}=manifest;
 return {manifest:{...config,api:'godot-web/2',runtime:id},files:rest,engine}
}
function save(dir,id,bytes){
 if(digest(bytes)!==id)throw Error('The player runtime has changed.');
 fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,id+'.pfr');
 if(fs.existsSync(file)){
  if(digest(fs.readFileSync(file))!==id)throw Error('The runtime at the destination does not match.');
 }else fs.writeFileSync(file,bytes,{flag:'wx'});
 return file
}
function read(file,manifest){
 const base=path.dirname(path.resolve(file)),id=manifest.runtime;
 if(!/^[0-9a-f]{64}$/.test(id))throw Error('Invalid runtime ID.');
 const roots=[path.join(base,'runtimes'),path.join(base,'site','runtimes'),path.resolve('runtimes')];
 if(path.basename(base)==='embed')roots.push(path.resolve(base,'../runtimes'),path.resolve(base,'../../runtimes'));
 if(process.env.PLAYFRAME_RUNTIMES)roots.unshift(process.env.PLAYFRAME_RUNTIMES);
 const source=roots.map(d=>path.join(d,id+'.pfr')).find(f=>fs.existsSync(f));
 if(!source)throw Error('Runtime missing. Keep the runtimes folder alongside the .pvid file or set PLAYFRAME_RUNTIMES.');
 const raw=fs.readFileSync(source);
 if(digest(raw)!==id)throw Error('Runtime mismatch. Rebuild the player with the matching export template.');
 PVID.readRuntime(raw,manifest.godot);
 return raw
}
function convert(src,out){
 if(!src||!out||path.resolve(src)===path.resolve(out))throw Error('node shared.cjs bundled.pvid shared.pvid');
 const original=fs.readFileSync(src),p=PVID.parse(original);
 const next=create(p.manifest,p.files);
 const bytes=PVID.pack(p.video,next.manifest,next.files);
 save(path.join(path.dirname(out),'runtimes'),next.manifest.runtime,next.engine);
 fs.writeFileSync(out,bytes,{flag:'wx'});
 return {title:p.manifest.title,original:original.length,shared:bytes.length,engine:next.engine.length,id:next.manifest.runtime}
}
module.exports={create,save,read,convert};
if(require.main===module)try{console.log(convert(...process.argv.slice(2)))}catch(e){console.error(e.message);process.exitCode=1}
