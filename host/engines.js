// Only the player registers sources. A package can reference an ID but cannot supply a URL.
const PlayFrameEngines=(()=>{
 const pending=new Map(),registry=new Map();
 for(const node of document.querySelectorAll('script[data-engine]'))registry.set(node.dataset.engine,node);
 async function checked(bytes,id,version){
  if(!globalThis.crypto?.subtle)throw Error('Open the player over HTTPS or localhost to verify the engine.');
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==id)throw Error('The engine is incomplete or has been modified.');
  return PVID.readRuntime(bytes,version)
 }
 async function load(id,version,node){
  if(!node.dataset.url){
   return checked(Uint8Array.from(atob(node.textContent.trim()),c=>c.charCodeAt(0)),id,version)
  }
  const url=new URL(node.dataset.url,document.baseURI);
  if(url.origin!==location.origin||!['http:','https:'].includes(url.protocol))throw Error('This engine source is not allowed.');
  const key=new URL('/.playframe-cache/'+id+'.pfr',url.origin).href;
  async function open(){
   let cache;
   try{cache=await globalThis.caches?.open('playframe-engines-v1')}catch{}
   if(cache){
    try{
     const res=await cache.match(key);
     if(res)return await checked(new Uint8Array(await res.arrayBuffer()),id,version)
    }catch{try{await cache.delete(key)}catch{}}
   }
   const res=await fetch(url.href,{mode:'same-origin',cache:'no-store',signal:AbortSignal.timeout(90000)});
   if(!res.ok||Number(res.headers.get('Content-Length'))>PVID.MAX)throw Error('Unable to download the Godot engine.');
   const bytes=new Uint8Array(await res.arrayBuffer());
   const files=await checked(bytes,id,version);
   if(cache)try{await cache.put(key,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
   return files
  }
  // Coordinate independent tabs/embeds as well as callers in this document.
  let locks;
  try{locks=navigator.locks}catch{}
  if(!locks)return open();
  let acquired=false;
  try{return await locks.request('playframe-'+id,()=>{acquired=true;return open()})}
  catch(e){if(acquired)throw e;return open()}
 }
 async function resolve(pack){
  const m=pack.manifest;
  if(m.api!=='godot-web/2')return pack;
  const id=m.runtime,node=registry.get(id);
  if(!node||node.dataset.version!==m.godot)throw Error('This player lacks the engine required by the game. Use the player that came with the demo.');
  if(!pending.has(id)){
   const promise=load(id,m.godot,node).catch(e=>{pending.delete(id);throw e});
   pending.set(id,promise)
  }
  const engine=await pending.get(id);
  return {...pack,files:{...pack.files,...engine}}
 }
 return {resolve}
})();
