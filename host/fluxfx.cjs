// FluxFX • small original interaction sounds, usable in Node or inline in a browser.
// Browser: FluxFX.play(context, 'rotate', 0.8, optionalOutputNode)
// Terminal: node fluxfx.cjs effects.wav flux.json
(function(root){
'use strict';
const hz=44100,cache={},lengths={move:.056,rotate:.094,lock:.175,clear:.345,swish:.22};
function sample(id){
 if(cache[id])return cache[id];
 const buf=new Float32Array(Math.ceil(lengths[id]*hz));
 let seed=20804711;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
 // Chirps with exponential pitch decay and short attack/release.
 function chirp(time,duration,gain,f0,f1,sweep,fall,odd=0){
  const p0=Math.round(time*hz);
  let phase=0;
  for(let i=0;i<duration*hz&&i+p0<buf.length;i++){
   const t=i/hz;
   phase+=Math.PI*2*(f1+(f0-f1)*Math.exp(-t/sweep))/hz;
   const env=Math.min(1,t/.0016,(duration-t)/.007)*Math.exp(-t/fall);
   buf[p0+i]+=gain*env*(Math.sin(phase)+odd*Math.sin(3*phase));
  }
 }
 function spray(duration,gain,peak,low,high){
  let slow=0,quick=0;
  for(let i=0;i<hz*duration&&i<buf.length;i++){
   const t=i/hz,q=t/peak,x=rand(),fc=low+(high-low)*(1-Math.exp(-q));
   slow+=(x-slow)*Math.min(.9,fc*.8/hz);
   quick+=(x-quick)*Math.min(.95,fc*5/hz);
   buf[i]+=gain*(quick-slow)*q*Math.exp(1-q)*Math.min(1,(duration-t)/.02)
  }
 }
 switch(id){
  case 'move':
   chirp(0,.055,.124,1180,352,.008,.013,.13);
   break;
  case 'rotate':
   chirp(0,.083,.138,320,1000,.025,.027,.11);
   chirp(.033,.055,.072,733,1510,.016,.016);
   break;
  case 'lock':
   chirp(0,.174,.415,282,85,.016,.046,.1);
   chirp(0,.075,.169,830,220,.003,.016,.05);
   spray(.046,.25,.0028,3800,1450);
   break;
  case 'clear':
   // Glancing, inharmonic crystal partials.
   chirp(0,.158,.168,619,1556,.021,.046);
   chirp(.022,.234,.107,2167,2001,.014,.06);
   chirp(.055,.28,.118,1630,1648,.032,.079);
   chirp(.103,.195,.058,3100,3307,.016,.06);
   spray(.28,.07,.053,1800,8300);
   break;
  case 'swish':
   spray(.219,.24,.04,420,3400);
   chirp(0,.166,.067,110,428,.071,.062,.1);
   break;
 }
 cache[id]=buf;return buf
}
const buffers=new WeakMap();
function play(ctx,id,gain=1,output=ctx.destination){
 if(!Object.hasOwn(lengths,id))return;
 if(!buffers.has(ctx))buffers.set(ctx,{});
 const bank=buffers.get(ctx);
 if(!bank[id]){
  const wave=sample(id);
  bank[id]=ctx.createBuffer(1,wave.length,hz);bank[id].copyToChannel(wave,0)
 }
 const src=ctx.createBufferSource(),vol=ctx.createGain();
 vol.gain.value=gain;src.buffer=bank[id];src.connect(vol);vol.connect(output);src.start()
}
root.FluxFX={play};
})(globalThis);
