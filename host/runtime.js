// Only this fixed bridge goes into the sandboxed document. The cartridge code
// is transferred as data and executed inside a disposable dedicated Worker.
function bridge(){
 let worker,port,link;
 window.addEventListener('message',function begin(e){
  if(e.source!==parent||!e.ports[0]||port)return;
  port=e.ports[0];
  port.onmessage=({data:m})=>{
   try{
    if(m.op==='stop'){worker?.terminate();if(link)URL.revokeObjectURL(link);port.close();return}
    if(m.op==='boot'&&!worker){
     link=URL.createObjectURL(new Blob([m.source],{type:'text/javascript'}));
     worker=new Worker(link);
     worker.onmessage=({data:v})=>{
      if(v?.image instanceof ImageBitmap)port.postMessage(v,[v.image]);
      else if(v?.op==='error'||v?.op==='replay')port.postMessage(v)
     };
     worker.onerror=()=>port.postMessage({op:'error'});
     delete m.source
    }
    worker.postMessage(m)
   }catch{port.postMessage({op:'error'})}
  };
  port.postMessage({op:'ready'})
 })
}
function driver(){
 let board,g;
 self.onmessage=async({data:m})=>{
  try{
   if(m.op==='boot'){
    board=new OffscreenCanvas(m.w,m.h);g=board.getContext('2d',{alpha:false});
    await Game.init(m.data,m.assets);await Game.seek(m.frame)
   }else if(m.op==='steps'){
    for(const command of m.commands){
     Game.step(command);if(Game.status().over)break
    }
   }else if(m.op==='replay'){
    const text=JSON.stringify(Game.replay?.()||null);
    postMessage({op:'replay',text:text.length<=1048576?text:'null'});return
   }else return;
   Game.draw(g);
   const {score=0,over=false,sfx=''}=Game.status(),image=board.transferToImageBitmap();
   postMessage({op:'draw',image,score:Number(score),over:!!over,sfx:String(sfx).slice(0,12),canReplay:typeof Game.replay==='function'},[image])
  }catch{postMessage({op:'error'})}
 }
}
function launch(pkg,frame,receive,fail){
 const shell=document.createElement('iframe'),{port1,port2}=new MessageChannel();
 shell.hidden=true;shell.setAttribute('sandbox','allow-scripts');shell.setAttribute('title','Game sandbox');
 const policy="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";
 shell.srcdoc='<!doctype html><html lang="en"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>('+bridge.toString()+')()<\/script>';
 const {width:w,height:h}=pkg.manifest;
 let waiting=true,stopped=false,timer;
 function timeout(ms){clearTimeout(timer);timer=setTimeout(()=>{if(!stopped)fail()},ms)}
 function post(m){port1.postMessage(m)}
 port1.onmessage=({data:m})=>{
  if(stopped)return;
  if(m?.op==='ready'){
   const assets=Object.create(null);
   for(const [k,v] of Object.entries(pkg.files)){
    if(!['game.js','data.json','loop.mp3','video.webm'].includes(k))assets[k]=Uint8Array.from(v).buffer
   }
   post({op:'boot',frame,w,h,data:pkg.data,assets,source:pkg.code+'\n;('+driver.toString()+')()'});
  }else if(m?.op==='draw'&&waiting&&m.image instanceof ImageBitmap&&m.image.width===w&&m.image.height===h){
   clearTimeout(timer);waiting=false;receive(m)
  }else if(m?.op==='replay'&&typeof m.text==='string'&&m.text.length<=1048576)receive(m);
  else fail()
 };
 shell.onload=()=>shell.contentWindow?.postMessage('start','*',[port2]);
 document.body.append(shell);timeout(7500);
 return {
  get busy(){return waiting},
  step(commands){if(waiting||stopped)return;waiting=true;timeout(2500);post({op:'steps',commands})},
  replay(){if(!stopped)post({op:'replay'})},
  stop(){if(stopped)return;stopped=true;clearTimeout(timer);post({op:'stop'});port1.close();shell.remove()}
 }
}
