'use strict';
const game=$('#game'),g=game.getContext('2d'),screen=$('#screen'),seek=$('#seek'),take=$('#take'),guide=$('#guide'),msg=$('#message'),pause=$('#pause'),restart=$('#restart');
const pad=$('#pad'),back=$('#back'),catalog=$('#catalog'),exportBtn=$('#export');
let video=$('video'),pkg=null,frame=0,active=null,frozen=false,held=null,moves=[],toastID,loading=0,mediaURL,ready=false,session=null,local=false,busy=false,trusted=false;
const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const mode=new URLSearchParams(location.search);
let canGL;
function preferLite(){
 if(mode.has('lite')||navigator.connection?.saveData)return true;
 if(canGL===undefined){
  try{
   const probe=document.createElement('canvas').getContext('webgl2');canGL=!!probe;
   probe?.getExtension('WEBGL_lose_context')?.loseContext()
  }catch{canGL=false}
 }
 return !canGL
}
const embedView=mode.has('embed')||document.body.classList.contains('embed');
if(embedView){
 document.body.classList.add('embed');
 const overlay=document.createElement('div');overlay.className='overlays';
 label(back,'Back to video');back.replaceChildren(back.querySelector('i'));
 overlay.append(back,pause,$('#sound'),$('#full'));$('main').append(overlay);
 let idleTimer;
 const wake=()=>{overlay.classList.remove('idle');clearTimeout(idleTimer);idleTimer=setTimeout(()=>overlay.classList.add('idle'),2600)};
 addEventListener('pointermove',wake,{passive:true});addEventListener('pointerdown',wake,{passive:true});wake()
}
function resize(){
 const {width:w,height:h}=$('main').getBoundingClientRect();
 if(!w||!h)return;
 const ratio=pkg?pkg.manifest.width/pkg.manifest.height:9/16;
 const rh=embedView?Math.min(h,w/ratio):Math.max(1,Math.min(h-$('#actions').offsetHeight-15,(w-10)/ratio));
 document.documentElement.style.setProperty('--rw',rh*ratio+'px');
 document.documentElement.style.setProperty('--rh',rh+'px');
 if(!embedView)sunset($('#scenery'),w,h)
}
new ResizeObserver(resize).observe($('main'));resize();
function tell(str){
 clearTimeout(toastID);$('#toast').textContent=str;$('#toast').hidden=false;
 toastID=setTimeout(()=>$('#toast').hidden=true,4200)
}
function track(i){
 frame=Math.min(pkg.manifest.frames-1,Math.max(0,i));
 seek.value=frame;seek.style.setProperty('--pos',100*frame/Math.max(1,seek.max)+'%');
 $('#now').textContent=time(frame/30)
}
function display(){
 const live=!!active,stopped=live?frozen||active.over:video.paused;
 document.body.classList.toggle('live',live);
 $('#badge').innerHTML='<i>'+icon(live?'pad':'play')+'</i>'+(live?'Playing':'Video');
 take.hidden=live;take.disabled=!ready||busy;pad.hidden=back.hidden=!live;seek.disabled=live||!ready||busy;
 exportBtn.hidden=!active?.canReplay;
 const gd=!!session?.godot||!!session?.lite;
 if(live&&session?.lite)$('#badge').innerHTML='<i>'+icon('pad')+'</i>Lite mode';
 if(gd)pad.hidden=true;
 if(embedView)screen.classList.toggle('with-pad',live&&!gd);
 $('#gdHint').hidden=!(gd&&live);
 game.hidden=!live||!!session?.godot;video.style.visibility=live?'hidden':'visible';
 pause.innerHTML='<i>'+icon(stopped?'play':'pause')+'</i>';
 label(pause,active?.over?'Play again':stopped?'Resume':'Pause');
 label(restart,live?'Restart from the point you took control':'Restart video');
 label(screen,live?active.over?'Play again':stopped?'Resume':gd?pkg.manifest.help:pkg.manifest.labels[pkg.manifest.tap==='up'?2:4]:pkg?.manifest.sync===false?'Play from the start':'Take control');
 msg.hidden=!(live&&stopped);
 if(!msg.hidden){
  $('#message strong').textContent=active.over?'Game over':'Paused';
  $('#message span').textContent=active.over?active.score+' points · Try again':'Tap to resume'
 }
 if(!busy)delete screen.dataset.wait;
 screen.classList.toggle('busy',busy||!ready)
}
let previous=0,acc=0,requestedReplay=false;
function release(){held=null;all('.pressed').forEach(el=>el.classList.remove('pressed'))}
function resetClock(){previous=performance.now();acc=0;moves=[];release()}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
function stop(){
 requestedReplay=false;session?.stop();session=null;busy=false;soundtrack?.pause();active=null;frozen=false;resetClock()
}
function receive(m){
 if(m.op==='replay'){
  if(!requestedReplay)return;requestedReplay=false;
  if(m.text==='null')return tell('No replay is available at this point.');
  try{const text=JSON.stringify(JSON.parse(m.text));download(new Blob([text],{type:'application/json'}),'replay.json')}catch{tell('Invalid replay.')}
  return
 }
 g.drawImage(m.image,0,0);m.image.close();
 const initial=busy;
 active={score:Number.isFinite(m.score)?m.score:0,over:m.over===true,canReplay:m.canReplay===true};
 if(initial){
  busy=false;previous=performance.now();display()
 }
 if(typeof m.sfx==='string'&&['clear','lock','move','rotate','swish'].includes(m.sfx))fx(m.sfx);
 if(active.over){soundtrack?.pause();release();display()}
}
async function complete(pack,lite=false){
 if(!pack.deferredSrc)return pack;
 const res=lite?await fetch(pack.liteSrc):await fetch(pack.deferredSrc,{headers:{Range:'bytes='+pack.video.length+'-'}});
 if(!res.ok)throw Error('Download failed. Check your connection and try again.');
 const tail=new Uint8Array(await res.arrayBuffer());
 let bytes=tail;
 if(lite||res.status===206){
  if(tail.length+pack.video.length>PVID.MAX)throw Error('The game package is too large.');
  bytes=new Uint8Array(tail.length+pack.video.length);bytes.set(pack.video);bytes.set(tail,pack.video.length)
 }
 const out=PVID.parse(bytes);
 if(pack.manifest.title!==out.manifest.title||out.manifest.frames!==pack.manifest.frames||(lite?!out.manifest.lite:out.manifest.api!==pack.manifest.api))throw Error('This preview is out of date. Reload the page.');
 return out
}
async function assume(){
 if(!ready||busy||document.querySelector('dialog[open]'))return;
 if(local&&!trusted){video.pause();$('#trust').showModal();return}
 video.pause();stop();busy=true;
 const before=pkg;display();
 if(soundChoice!==false)enableAudio();
 if(pkg.deferredSrc){
  try{
   const lite=!!before.liteSrc&&preferLite();
   const full=await complete(before,lite);if(pkg!==before)return;
   if(lite)full.fullPreview=before;
   pkg=full;prepareMusic(pkg.files['loop.mp3'])
  }catch(e){if(pkg===before){stop();display();tell(e.message)}return}
 }
 if(pkg.manifest.api.startsWith('godot-web/')){
  if(pkg.files['lite.js']&&preferLite())return startCanvas(PVID.parse(PVID.lite(pkg)));
  const selected=pkg;
  let loaded;
  if(selected.manifest.api==='godot-web/2')screen.dataset.wait='Loading Godot…';
  try{loaded=await PlayFrameEngines.resolve(selected)}
  catch(e){
   if(pkg!==selected)return;
   if(selected.files['lite.js']){tell('Engine unavailable. Starting lite mode.');return startCanvas(PVID.parse(PVID.lite(selected)))}
   stop();display();tell(e.message);return
  }
  if(pkg!==selected)return;
  document.activeElement.blur();
  session=launchGodot(loaded,frame,()=>{
   busy=false;active={over:false};liveMusic();display();
   if(document.hidden)toggle()
  },message=>{
   stop();display();
   if(pkg.files['lite.js']){
    tell('Godot failed to start. Starting lite mode.');busy=true;startCanvas(PVID.parse(PVID.lite(pkg)))
   }else tell(message)
  });
  return
 }
 startCanvas(pkg)
}
function startCanvas(cart){
 active={over:false};liveMusic();active=null;
 display();document.activeElement.blur();
 session=launch(cart,cart.manifest.sync===false?0:frame,receive,()=>{
  stop();display();tell('The game could not start. Check the game API and browser support for OffscreenCanvas.')
 });session.lite=!!cart.manifest.lite
}
$('#grant').onclick=()=>{trusted=true;$('#trust').close();assume()};
function play(){
 if(!ready||busy)return;
 const current=video;
 current.play().catch(e=>{
  if(e.name!=='AbortError'&&!active&&current===video){
   if(!video.muted){soundChoice=null;refreshSound();play()}
   else{display();tell('Press Play to watch the video.')}
  }
 })
}
function goBack(){
 if(!active&&!busy)return;
 stop();seekTo(frame);display();play();document.activeElement.blur()
}
function toggle(){
 if(!ready||busy)return;
 if(active){
  if(active.over)return assume();
  frozen=!frozen;session?.pause?.(frozen);resetClock();display();if(frozen)soundtrack?.pause();else startMusic()
 }else if(video.paused)play();else video.pause()
}
function seekTo(i){track(i);video.currentTime=(frame+.1)/30}
function input(cmd){
 if(!ready||document.querySelector('dialog[open]'))return;
 if(!active&&!busy)assume();
 if((!active&&!busy)||frozen||active?.over)return;
 if(session?.godot)return;
 if(moves.length<5)moves.push(cmd)
}
function animate(t){
 if(active&&!frozen&&!active.over&&session&&!session.busy){
  acc+=Math.min(140,Math.max(0,t-previous));previous=t;
  const commands=[];
  while(acc>=1000/30){
   acc-=1000/30;
   if(held&&t>=held.next){input(held.cmd);held.next=t+(held.cmd==='down'?36:76)}
   commands.push(moves.shift()||'')
  }
  if(commands.length)session.step(commands)
 }else if(ready&&!active&&!busy&&!video.seeking&&!video.paused&&!video.requestVideoFrameCallback){
  track(Math.floor(video.currentTime*30))
 }
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate);
function watch(v){
 function presented(_,info){
  if(video!==v)return;
  if(!active&&!busy&&!v.seeking)track(Math.round(info.mediaTime*30));
  v.requestVideoFrameCallback(presented)
 }
 if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(presented);
 v.onplay=v.onpause=()=>{if(v===video&&!active&&!busy)display()};
 v.onseeked=()=>{if(v===video&&!active&&!busy)track(Math.floor(v.currentTime*30+.001))};
 v.onerror=()=>{if(v===video)tell('This video track could not be played.')}
}
function help(m){
 $('#about').textContent=m.help;
 $('#keys').replaceChildren();
 $('#gdHint').textContent=m.help;
 $('#guide p:last-child').textContent=m.sync===false?'This video previews the game. Your game starts at the beginning.':'Tap the video to play from that point. Returning to the video ends your game.';
 if(m.api.startsWith('godot-web/')||m.lite)return;
 m.labels.forEach((s,i)=>{
  const row=document.createElement('div');row.className='short';
  const labelText=document.createElement('span'),kbd=document.createElement('kbd');
  labelText.textContent=s;kbd.textContent=['←','→','↑','↓','Space'][i];row.append(labelText,kbd);$('#keys').append(row);
  label(all('[data-act]')[i],s)
 });
 const icons=m.tap==='up'?['rotate','drop']:['up','action'];
 all('[data-act]')[2].querySelector('i').innerHTML=icon(icons[0]);
 all('[data-act]')[4].querySelector('i').innerHTML=icon(icons[1])
}
async function loadClip(bytes,button=null,preview=null){
 const serial=++loading;
 try{
  const parsed=preview||PVID.parse(bytes),m=parsed.manifest;
  let v,url;
  for(const [file,mime] of [[parsed.video,'video/mp4'],[parsed.files['video.webm'],'video/webm']]){
   if(!file)continue;
   v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='auto';v.disablePictureInPicture=true;
   url=URL.createObjectURL(new Blob([file],{type:mime}));
   const ok=await new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(false),8000);
    v.onloadeddata=()=>{clearTimeout(timer);resolve(true)};
    v.onerror=()=>{clearTimeout(timer);resolve(false)};v.src=url;v.load()
   });
   v.onerror=v.onloadeddata=null;
   if(ok&&Math.abs(v.videoWidth/v.videoHeight-m.width/m.height)<.01&&Math.abs(v.duration-m.frames/30)<.055)break;
   URL.revokeObjectURL(url);v=null
  }
  if(!v)throw Error('The video is incompatible or its duration does not match the replay.');
  if(serial!==loading){URL.revokeObjectURL(url);return}
  stop();video.pause();video.replaceWith(v);video=v;
  if(mediaURL)URL.revokeObjectURL(mediaURL);mediaURL=url;
  local=!button;trusted=!local;
  const route=button?.dataset.integrate;
  $('#integrate').hidden=!route;
  if(route)$('#integrate').href=route;
  pkg=parsed;ready=true;take.lastChild.textContent=m.sync===false?'Play from the start':'Take control';take.onclick=assume;screen.onclick=()=>{if(!active)assume();else if(frozen||active.over)toggle();else input(pkg.manifest.tap)};prepareMusic(parsed.files['loop.mp3']);watch(v);
  document.title=m.title+' · PlayFrame';$('#stage').setAttribute('aria-label',m.title);
  game.width=m.width;game.height=m.height;help(m);
  for(const b of all('#catalog button'))b.setAttribute('aria-pressed',String(b===button));
  if(local){tell(m.title+' · PVID 3 loaded');if(!catalog.children.length)catalog.textContent=m.title.slice(0,16)}
  seek.max=m.frames-1;$('#duration').textContent=time(m.frames/30);
  resize();track(0);display();play()
 }catch(e){tell(e.message)}
}
async function openFile(file){
 if(!file)return;choice++;loading++;
 if(file.size>PVID.MAX)return tell('The maximum file size is 64 MiB.');
 try{await loadClip(new Uint8Array(await file.arrayBuffer()))}
 catch(e){tell('Unable to read the file.')}
}
$('#open').onclick=()=>$('#upload').click();
$('#upload').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
window.ondragover=e=>e.preventDefault();
window.ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])};
$('#save').onclick=async()=>{
 if(!ready||busy)return;
 if(pkg.deferredSrc||pkg.fullPreview){
  const before=pkg;busy=true;display();
  try{
   const full=await complete(before.fullPreview||before);if(pkg!==before)return;
   pkg=full;prepareMusic(pkg.files['loop.mp3']);busy=false;display()
  }catch(e){if(pkg===before){busy=false;display();tell(e.message)}return}
 }
 const shared=pkg.manifest.api==='godot-web/2';
 $('#binary').textContent=shared?'Game with shared engine (.pvid)':'Full game (.pvid)';
 $('#packinfo').textContent=pkg.manifest.title+' · PVID 3 · '+(pkg.bytes.length/1048576).toFixed(2)+' MiB'+(shared?' · Requires the PlayFrame 5 engine.':'');
 show($('#downloads'))
};
for(const id of ['binary','hybrid','movie'])$('#'+id).onclick=()=>{
 const file=pkg.manifest.title.replace(/[^A-Za-z0-9À-ÿ_-]/g,'_');
 download(new Blob([id==='movie'?pkg.video:pkg.bytes],{type:id==='binary'?'application/octet-stream':'video/mp4'}),file+({binary:'.pvid',hybrid:'_PlayFrame.mp4',movie:'_Video.mp4'})[id]);
 $('#downloads').close()
};
exportBtn.onclick=()=>{requestedReplay=true;session?.replay();exportBtn.blur()};
take.onclick=assume;back.onclick=goBack;pause.onclick=toggle;
restart.onclick=()=>{if(!ready||busy)return;if(active)return assume();seekTo(0);play()};
screen.onclick=()=>{if(!active)assume();else if(frozen||active.over)toggle();else input(pkg.manifest.tap)};
let scrub=false;
seek.onpointerdown=()=>{scrub=!video.paused;video.pause()};
seek.oninput=()=>{if(ready&&!active)seekTo(+seek.value)};
function endSeek(){if(scrub&&!active)play();scrub=false}
window.addEventListener('pointerup',endSeek);window.addEventListener('pointercancel',endSeek);
function show(d){
 if(!ready||busy)return;
 const resume=active?!frozen&&!active.over:!video.paused;
 if(resume)toggle();d.showModal();
 d.onclose=()=>{if(resume&&!document.hidden)toggle()}
}
$('#help').onclick=()=>show(guide);
all('[data-close],#close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch(e){tell('Fullscreen is unavailable in this browser.')}
};
document.onfullscreenchange=()=>{
 $('#full i').innerHTML=icon(document.fullscreenElement?'shrink':'full');
 label($('#full'),document.fullscreenElement?'Exit fullscreen':'Fullscreen')
};
if(!document.fullscreenEnabled)$('#full').hidden=true;
function press(cmd,id){
 input(cmd);
 if((!active&&!busy)||frozen||active?.over)return;
 if(['left','right','down'].includes(cmd))held={id,cmd,next:performance.now()+(cmd==='down'?95:190)};
 $('[data-act='+cmd+']').classList.add('pressed')
}
all('[data-act]').forEach(b=>{
 b.onpointerdown=e=>{
  e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.act,e.pointerId)
 };
 b.onlostpointercapture=e=>{if(held?.id===e.pointerId)held=null;b.classList.remove('pressed')};
 b.onclick=e=>{if(!e.detail)input(b.dataset.act)}
});
const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Space:'action'};
window.onkeydown=e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||!ready)return;
 if(e.code==='KeyM'){if(!e.repeat)toggleSound();return}
 if(e.code==='KeyP'||e.code==='KeyV'){
  e.preventDefault();if(!e.repeat)e.code==='KeyP'?toggle():goBack();return
 }
 if(e.target===seek&&e.code.startsWith('Arrow')&&!active)return;
 if(e.code==='Enter'&&e.target===screen){screen.click();return}
 if(e.code==='Space'&&e.target.closest('button')&&e.target.matches(':focus-visible')&&!active)return;
 if(e.code==='KeyW'&&session?.lite&&!e.repeat)input('up');
 if(keys[e.code]){e.preventDefault();if(!e.repeat)press(keys[e.code],e.code)}
};
window.onkeyup=e=>{
 if(held?.id===e.code)held=null;
 if(keys[e.code])$('[data-act='+keys[e.code]+']').classList.remove('pressed')
};
window.onblur=()=>{release();if(!session?.godot&&active&&!active.over&&!frozen)toggle()};
document.onvisibilitychange=()=>{if(document.hidden&&active&&!active.over&&!frozen)toggle()};
// Sound follows real playback in video mode. The game continues the same loop
// at takeover and triggers its own effects, independently of the movie.
let soundtrack=null,soundUrl=null,ctx=null,soundChoice=null,webMix=null;
const soundButton=$('#sound');
function refreshSound(){
 const on=soundChoice===true;
 video.muted=!on;
 soundButton.innerHTML='<i>'+icon(on?'volume':'muted')+'</i><span>'+(on?'Sound on':'Unmute')+'</span>';
 label(soundButton,on?'Mute (M)':'Unmute (M)');
 soundButton.setAttribute('aria-pressed',String(on));
 soundButton.classList.toggle('off',!on);
 if(webMix)webMix.gain.value=on?.813:0;
 session?.audio?.();if(soundtrack)soundtrack.muted=!on
}
function enableAudio(){
 try{
  if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();webMix=ctx.createGain();webMix.connect(ctx.destination)}
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }catch{}
}
function fx(id){
 if(ctx&&webMix&&soundChoice)FluxFX.play(ctx,id,1,webMix)
}
function startMusic(){
 if(soundtrack&&active&&!active.over&&!frozen&&soundChoice){
  soundtrack.play().catch(e=>{if(active&&soundChoice&&e.name!=='AbortError')tell('Tap the sound button to enable music.')})
 }
}
function prepareMusic(music){
 soundtrack?.pause();soundtrack=null;
 if(soundUrl)URL.revokeObjectURL(soundUrl);
 if(music?.length){
  soundUrl=URL.createObjectURL(new Blob([music],{type:'audio/mpeg'}));
  soundtrack=new Audio(soundUrl);soundtrack.preload='auto';soundtrack.volume=.94;soundtrack.loop=true
 }
 refreshSound()
}
function liveMusic(){
 if(soundChoice===null)soundChoice=true;
 if(soundChoice)enableAudio();
 refreshSound();
 if(soundtrack){soundtrack.currentTime=(frame/30)%(soundtrack.duration||20);startMusic()}
 fx('swish')
}
function toggleSound(){
 soundChoice=!soundChoice;
 if(soundChoice)enableAudio();
 refreshSound();
 if(soundChoice&&active){
  if(soundtrack?.paused&&Number.isFinite(soundtrack.duration))soundtrack.currentTime=(frame/30)%soundtrack.duration;
  startMusic();fx('move')
 }else if(soundChoice&&ready&&video.paused&&!busy)play();
 soundButton.blur()
}
soundButton.onclick=toggleSound;
refreshSound()

let choice=0;
const sources=all('script[data-title]');
const buttons=sources.map((el,index)=>{
 const button=document.createElement('button');
 if(el.dataset.integrate)button.dataset.integrate=el.dataset.integrate;
 button.innerHTML='<i>'+icon(el.dataset.title==='Lumen'?'pad':el.dataset.title==='Orbit'?'orbit':'flux')+'</i>';
 button.append(document.createTextNode(el.dataset.title));catalog.append(button);
 button.onclick=async()=>{
  const id=++choice;loading++;
  button.blur();
  if(!ready)display();
  try{
   let bytes;
   if(el.dataset.preview&&el.dataset.meta){
    const res=await fetch(el.dataset.preview);
    if(!res.ok)throw Error('Unable to download the video.');
    const preview={manifest:JSON.parse(el.dataset.meta),video:new Uint8Array(await res.arrayBuffer()),files:{},deferredSrc:el.dataset.src,liteSrc:el.dataset.lite};
    if(choice===id)await loadClip(null,button,preview);
    return
   }
   if(el.dataset.src){
    const res=await fetch(el.dataset.src);
    if(!res.ok)throw Error('Unable to download the game.');
    bytes=new Uint8Array(await res.arrayBuffer())
   }else{
    bytes=Uint8Array.from(atob(el.textContent.trim()),c=>c.charCodeAt(0))
   }
   if(choice===id)await loadClip(bytes,button)
  }catch(e){tell(e.message)}
 };
 return button
});
if(buttons.length){
 const target=sources.findIndex(el=>el.dataset.title===mode.get('game'));
 buttons[Math.max(0,target)].click()
}else{
 catalog.textContent='PVID 3';take.disabled=false;
 take.lastChild.textContent='Open game';take.onclick=()=>$('#upload').click();
 msg.hidden=false;$('#message strong').textContent='PlayFrame';
 $('#message span').textContent='Drop a .pvid, .vid or hybrid MP4 file here';
 screen.onclick=take.onclick
}
