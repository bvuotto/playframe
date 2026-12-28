// This bootstrap executes in an opaque-origin iframe. It has no reference to the host.
function godotChild(){
 'use strict';
 const canvas=document.querySelector('canvas');
 let bound,booted=false,started=false,dead=false,muted=true;
 const send=(type,extra={})=>parent.postMessage({type,...extra},'*');
 const error=e=>{if(!dead){dead=true;send('pf-error',{msg:String(e?.message||e).slice(0,160)})}};
 window.playframeHost=true;
 window.playframeBind=callback=>{bound=callback};
 window.playframeReady=()=>send('pf-ready');
 const contexts=[];
 if(window.AudioContext){
  const Base=AudioContext;
  window.AudioContext=class extends Base{
   constructor(...a){super(...a);contexts.push(this);if(muted)this.suspend().catch(()=>{})}
  };
 }
 function audio(off){
  muted=off;
  for(const c of contexts)if(c.state!=='closed')(off?c.suspend():c.resume()).catch(()=>{})
 }
 addEventListener('pointerdown',()=>audio(muted),true);
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(['KeyM','KeyV','KeyP'].includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat)send('pf-key',{code:e.code});
  }
 },true);
 async function decompress(bytes,gzip,max){
  if(!gzip){if(bytes.length>max)throw Error('The asset is too large.');return bytes}
  if(!window.DecompressionStream)throw Error('Use a browser that supports gzip decompression.');
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks=[];let size=0;
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.length;if(size>max){reader.cancel();throw Error('The decompressed asset exceeds the size limit.')}
   chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
 }
 async function boot(data){
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)throw Error('WebGL 2 is unavailable. Enable hardware acceleration or try another browser.');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const assets=new Map();
  for(const k of ['game.js','game.wasm','game.pck','game.audio.worklet.js','game.audio.position.worklet.js']){
   const bytes=data.files[k+((k==='game.pck'?data.gzip:data.engineGzip)?'.gz':'')];
   if(bytes)assets.set(k,await decompress(bytes,k==='game.pck'?data.gzip:data.engineGzip,k.endsWith('.js')?4194304:134217728));
  }
  window.fetch=async input=>{
   const key=String(input).replace(/^\.\//,'');
   if(!assets.has(key))throw Error('External asset unavailable.');
   const bytes=assets.get(key);
   return new Response(bytes,{headers:{'Content-Type':key.endsWith('.wasm')?'application/wasm':'application/octet-stream','Content-Length':String(bytes.length)}})
  };
  const jsURL=b=>URL.createObjectURL(new Blob([b],{type:'text/javascript'}));
  let code=new TextDecoder().decode(assets.get('game.js'));
  for(const suffix of ['.audio.worklet.js','.audio.position.worklet.js']){
   const worklet=assets.get('game'+suffix);
   if(worklet)code=code.replaceAll('`'+'$'+'{loadPath}'+suffix+'`',JSON.stringify(jsURL(worklet)))
  }
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.onload=resolve;script.onerror=()=>reject(Error('Unable to load the web engine.'));
   script.src=jsURL(code);document.head.append(script)
  });
  const engine=new Engine({canvas,executable:'game',mainPack:'game.pck',canvasResizePolicy:2,focusCanvas:true,
   args:[],persistentPaths:[],gdextensionLibs:[],onPrintError:(...s)=>console.warn(...s),onExit:()=>error('The game has ended.')});
  await engine.startGame();assets.clear()
 }
 addEventListener('message',e=>{
  if(e.source!==parent)return;
  const m=e.data;
  if(m?.type==='pf-boot'&&!booted){booted=true;boot(m).catch(error)}
  else if(m?.type==='pf-audio')audio(m.off);
  else if(m?.type==='pf-start'||m?.type==='pf-pause'){
   if(!bound)return;
   if(!started||!m.paused)canvas.focus();
   started=true;bound(e);audio(!!m.off||!!m.paused)
  }
 })
}
function launchGodot(pack,at,success,fail){
 const iframe=document.createElement('iframe');
 iframe.id='godotFrame';iframe.title=pack.manifest.title;
 iframe.setAttribute('sandbox','allow-scripts');
 iframe.setAttribute('allow','autoplay; gamepad');iframe.referrerPolicy='no-referrer';
 const policy="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data: blob:; worker-src blob:; media-src blob:; connect-src 'none'";
 iframe.srcdoc='<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>*{margin:0;border:0}body,canvas,html{width:100%;height:100%;display:block;overflow:hidden;background:#06091d;outline:none;touch-action:none}</style><canvas tabindex="0" id="canvas"></canvas><script>('+godotChild.toString()+')()<\/script>';
 let running=false,closed=false;
 const timer=setTimeout(()=>fail('The game failed to start. Check the plugin and browser support for WebGL 2.'),45000);
 const post=(type,extra={})=>iframe.contentWindow?.postMessage({type,off:!soundChoice,...extra},'*');
 function receiveGD(e){
  if(closed||e.source!==iframe.contentWindow)return;
  const m=e.data;
  if(m?.type==='pf-ready'&&!running){
   running=true;clearTimeout(timer);success();iframe.classList.add('visible');
   iframe.focus();post('pf-start',{frame:pack.manifest.sync?at:0})
  }else if(m?.type==='pf-error')fail(String(m.msg||'Godot failed to start.').slice(0,160));
  else if(running&&m?.type==='pf-key'&&!document.querySelector('dialog[open]')){
   if(m.code==='KeyP')toggle();if(m.code==='KeyM')toggleSound();if(m.code==='KeyV')goBack()
  }
 }
 iframe.onload=()=>{iframe.onload=null;post('pf-boot',{files:pack.files,gzip:pack.manifest.gzip,engineGzip:pack.manifest.api==='godot-web/2'||pack.manifest.gzip})};
 addEventListener('message',receiveGD);screen.append(iframe);
 return {godot:true,busy:true,pause(paused){if(!paused)iframe.focus();post('pf-pause',{paused})},
  audio(){post('pf-audio',{off:frozen||!soundChoice})},
  stop(){closed=true;clearTimeout(timer);removeEventListener('message',receiveGD);iframe.remove()}}
}
