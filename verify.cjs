'use strict';
// Check the package without running its code. Use "node verify.cjs Lumen.pvid".
const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
require('./format.js');
const bytes=new Uint8Array(fs.readFileSync(process.argv[2]));
const pkg=PVID.parse(bytes);
if(pkg.manifest.api.startsWith('godot-web/')){
 const shared=pkg.manifest.api==='godot-web/2';
 const engine=shared?PVID.readRuntime(require('./shared.cjs').read(process.argv[2],pkg.manifest),pkg.manifest.godot):pkg.files;
 for(const key of ['game.js','game.wasm','game.pck']){
  const compressed=pkg.manifest.gzip||(shared&&key!=='game.pck');
  const file=(key==='game.pck'?pkg.files:engine)[key+(compressed?'.gz':'')];
  const raw=compressed?z.gunzipSync(file,{maxOutputLength:134217728}):file;
  if(key==='game.js')assert(raw.length>1);
  if(key==='game.wasm')assert(WebAssembly.validate(raw),'Invalid WebAssembly module');
  if(key==='game.pck')assert.equal(Buffer.from(raw.subarray(0,4)).toString(),'GDPC');
  console.log(key,raw.length,'bytes, packaged size',file.length)
 }
 if(pkg.files['lite.js']){
  const small=PVID.parse(PVID.lite(pkg));assert.equal(small.manifest.frames,pkg.manifest.frames);
  assert.deepEqual(small.video,pkg.video);console.log('Lite version',small.bytes.length)
 }
}
for(const pos of [4,pkg.video.length-2,bytes.length-1]){
 const test=bytes.slice();test[pos]^=1;assert.throws(()=>PVID.parse(test));
}
console.log(pkg.manifest.title,pkg.manifest.frames,'frames,',bytes.length,'bytes. Integrity checks passed.');
