// Orbit v1. Deterministic five-lane asteroid run at 30 Hz.
(function(){
'use strict';
let data,frame,x,lane,tilt,energy,score,health,over,shield,waves,stars,fx,hurt,sfx,seed,flash;
const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const position=i=>70+i*100;
const width=540,height=960;
function makeWaves(){
 waves=[];
 for(let i=0;i<5;i++)spawn(i)
}
function spawn(i){
 let [safe,alt]=data.waves[i%data.waves.length];
 const count=37+i*40;
 const hit=i<30?count:37+40*30+32*(i-30);
 waves.push({i,safe,alt,hit,objects:Array.from({length:5},(_,j)=>j===safe?'gem':j===alt?null:'rock')})
}
function reset(){
 frame=0;x=270;lane=2;tilt=0;score=0;health=3;energy=100;shield=0;hurt=0;fx=[];over=false;seed=data.seed;sfx='';flash=0;
 stars=Array.from({length:117},()=>[R()*width,R()*height,R()]);makeWaves()
}
function init(config){data=config;reset()}
function seek(n){reset();for(let i=0;i<n;i++)step(data.replay[i]||'');sfx=''}
function burst(xx,yy,c){
 for(let i=0;i<18;i++){
  let a=R()*Math.PI*2,v=R()*7+1;
  fx.push({x:xx,y:yy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:8+Math.floor(R()*12),c})
 }
}
function step(cmd){
 sfx='';
 if(over)return;
 frame++;if(shield>0)shield--;if(hurt>0)hurt--;if(flash>0)flash--;
 energy=Math.min(100,energy+.58);
 const old=lane;
 if(cmd==='left')lane=Math.max(0,lane-1);
 if(cmd==='right')lane=Math.min(4,lane+1);
 if(cmd==='down')lane=2;
 if(lane!==old)sfx='move';
 if((cmd==='action'||cmd==='up')&&energy>=99.99&&!shield){shield=48;energy=0;sfx='swish'}
 const dx=position(lane)-x; x+=Math.min(18,Math.max(-18,dx));
 tilt=tilt*.62+Math.sign(dx)*.38;
 for(const p of fx){p.x+=p.vx;p.y+=p.vy;p.t--;p.vy+=.18}
 fx=fx.filter(p=>p.t>0);
 for(const row of waves){
  const y=780+9*(frame-row.hit);
  if(Math.abs(y-780)>53)continue;
  row.objects.forEach((o,j)=>{
   if(!o||Math.hypot(position(j)-x,y-780)>(o==='rock'?49:45))return;
   if(o==='gem'){score+=100;flash=18;energy=Math.min(100,energy+9);burst(position(j),y,'#fff28a');sfx='clear'}
   else if(shield){score+=25;burst(position(j),y,'#7bfffd');sfx='rotate'}
   else if(!hurt){health--;hurt=22;burst(position(j),y,'#ff557d');sfx='lock';over=health===0}
   row.objects[j]=null;
  })
 }
 if(frame-waves[0].hit>30){waves.shift();spawn(waves[waves.length-1].i+1)}
 if(frame%3===0)score++
}
function status(){return {score,over,sfx}}
// Five-column pixel lettering keeps scores identical in the video and worker.
const bitmap={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,19,15],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[30,1,1,14,16,16,31],3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],'+':[0,4,4,31,4,4,0],'!':[4,4,4,4,4,0,4]
};
let g;
const b=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
function text(str,x,y,k,c){
 let start=x-(str.length*6-1)*k/2;
 for(let i=0;i<str.length;i++){
  const rows=bitmap[str[i]];if(!rows)continue;
  let xx=start+i*6*k;
  for(let r=0;r<7;r++)for(let q=0;q<5;q++)if(rows[r]&(16>>q))b(xx+q*k,y+r*k,k,k,c)
 }
}
function spark(x,y,z,c){
 b(x-z,y-z*3,z*2,z*6,c);b(x-z*3,y-z,z*6,z*2,c);b(x-z*2,y-z*2,z*4,z*4,c)
}
function halo(x,y,r,color){
 const h=g.createRadialGradient(x,y,0,x,y,r);
 h.addColorStop(0,color);h.addColorStop(1,color.slice(0,7)+'00');
 b(x-r,y-r,2*r,2*r,h)
}
function planet(){
 g.save();g.translate(356,289);g.rotate(-.33);
 halo(0,0,296,'#fa4eaf77');
 for(let side=0;side<2;side++){
  for(let [a,c,w] of [[257,'#d45bdf',4],[241,'#fe9d8c',12],[225,'#ffe3ab',5],[214,'#ff5f9d',11],[197,'#743c9c',6]]){
   g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.ellipse(0,0,a,a*.195,0,side?0:Math.PI,side?Math.PI:Math.PI*2);g.stroke()
  }
  if(side)break;
  g.save();g.beginPath();g.arc(0,0,132,0,Math.PI*2);g.clip();
  const v=g.createLinearGradient(-60,-135,65,125);
  ['#fff0b4','#ff9d79','#f95c88','#c8329d','#6c329c','#241551'].forEach((c,i)=>v.addColorStop(i/5,c));
  b(-132,-132,264,264,v);
  for(let i=0;i<32;i++){
   const y=-138+i*9;
   g.lineWidth=[3,6,9,2,3][i%5];g.strokeStyle=i%3?'#50196227':'#ffefcc36';g.beginPath();g.moveTo(-154,y);g.quadraticCurveTo(20,y+34,154,y+4);g.stroke()
  }
  g.fillStyle='#140d5380';g.beginPath();g.arc(66,51,129,0,Math.PI*2);g.fill();
  g.restore()
 }
 g.restore()
}
function backdrop(){
 const a=g.createLinearGradient(0,0,0,960);
 ['#0c0b2b','#311458','#552276','#2d1460','#130f35','#0d0d29'].forEach((c,i)=>a.addColorStop(i/5,c));b(0,0,540,960,a);
 halo(37,467,258,'#3271ff61');
 for(const [x,y,z] of stars){
  const yy=Math.round((y+frame*(1+z*3))%960);
  if(z>.946)spark(x,yy,1.2,z>.97?'#f4aaff':'#fff2bf');
  else b(x,yy,2,2+z*2,z>.6?'#ffc8f6':'#8e8acd')
 }
 planet();
 for(let j=0;j<6;j++)for(let y=0;y<21;y++)b(20+100*j,110+(y*40+frame*3)%753,2,12,'#bba3ff29')
}
const ship=[
 '.........w.........',
 '........www........',
 '........wcw........',
 '.......wwwww.......',
 '.......lwwwl.......',
 '.......lcccl.......',
 '......wlcdclw......',
 '......wlcdclw......',
 '..p..wwlcdclww..p..',
 '..w..wlldddllw..w..',
 '.pwllwwlllllwwllwp.',
 '.pwwwaawwwwwaawwwp.',
 'pwwwaaallwllaaawwwp',
 'plllldddllldddllllp',
 'ppddddaadddaaddddpp',
 'dd...dccdddccd...dd',
 'd....dppdddppd....d'
];
const shipColors={p:'#fb659d',w:'#fffef5',c:'#45fbff',l:'#9293e9',d:'#272354',a:'#5b4d9b'};
function player(){
 const y=780;
 halo(x,y+32,77,'#00dcff69');
 if(shield){
  g.lineWidth=4;g.strokeStyle=shield%4?'#83ffff':'#e2ffff';g.fillStyle='#42e3ff20';
  g.beginPath();g.arc(x,y,63,0,Math.PI*2);g.stroke();g.fill()
 }
 if(hurt>0&&hurt%4<2)g.globalAlpha=.42;
 g.save();g.translate(x,y);g.rotate(.14*tilt);
 for(let j of [-1,1]){
  let len=(frame*11%17)+25;
  b(j*15-6,29,12,len,'#4163ff');b(j*15-4,28,8,len-7,'#15eeff');b(j*15-2,29,4,len-15,'#eaffff')
 }
 ship.forEach((r,i)=>[...r].forEach((c,j)=>{if(c!=='.')b(j*5-47,i*5-44,5,5,shipColors[c])}));
 g.restore();g.globalAlpha=1;
 if(flash>0)text('+100',x,692+flash*1.6,4,'#fff593')
}
const rock=[
 '....aaaaaaa....','...ahhhhhhha...','..ahhhlllhlla..','.ahhlllllllmaa.','.ahlllmmlmmmba.','ahlllmddmmmmmba','ahllllmmmmmddba','ahllmmmmmmdmbba','ahlmmdmmmmmbbba','.almdmmmmmbbba.','.almmmmmbbbbba.','..ammmmbbbbba..','...abbbbbbba...','....aaaaaaa....'
];
const shades={a:'#231538',h:'#ff987f',l:'#c26b91',m:'#82528c',b:'#4d396e',d:'#5a3867'};
function asteroid(x,y,i){
 g.save();g.translate(x,y);
 g.rotate((frame*.014+i)*(i%2?1:-1));
 rock.forEach((r,u)=>[...r].forEach((c,j)=>{if(c!=='.')b(5*j-37,5*u-35,5.1,5.1,shades[c])}));g.restore()
}
function gem(x,y){
 halo(x,y,61,'#ffd85e99');
 spark(x,y,9,'#35143c');spark(x,y,7,'#ff8e46');spark(x,y,6,'#ffe751');spark(x,y,3,'#fffadd')
}
function hud(){
 b(0,0,540,97,'#09081ff2');b(0,97,540,2,'#9470e5');
 text('ORBIT',103,38,4,'#fff3fc');
 text(String(score).padStart(6,'0'),287,35,5,'#b6ff69');
 for(let i=0;i<3;i++){
  const xx=403+41*i,c=i<health?'#ff6386':'#413563';
  for(let [j,v] of [54,127,127,127,62,28,8].entries())for(let m=0;m<7;m++)if(v&(1<<m))b(xx+m*4,36+j*4,4,4,c)
 }
 b(0,865,540,95,'#0b0a24e8');b(0,865,540,2,'#725db0');
 text('SHIELD',92,904,3,'#fff0fe');
 for(let i=0;i<16;i++)b(174+i*21,903,16,24,i<energy*.16?(energy>=100?'#73ffd7':'#75a9f2'):'#342d61')
}
function draw(ctx){
 g=ctx;g.save();g.imageSmoothingEnabled=false;
 backdrop();
 for(const row of waves){
  const y=780+(frame-row.hit)*9;
  if(y<35||y>925)continue;
  row.objects.forEach((obj,j)=>{if(obj==='rock')asteroid(position(j),y,j+row.i*3);if(obj==='gem')gem(position(j),y)})
 }
 for(const p of fx)b(p.x,p.y,6,6,p.c);
 player();hud();g.restore()
}
function caption(ctx){
 g=ctx;g.save();
 const strings=['DODGE ASTEROIDS','COLLECT STARS','USE YOUR SHIELD','YOUR TURN!'];
 const i=Math.floor(frame/105),t=frame%105;
 if(i<4&&t<84){
  const str=strings[i],w=(str.length*6-1)*4+40;
  g.globalAlpha=Math.max(0,Math.min(1,(84-t)/9));
  g.translate(270,130+Math.max(0,7-t)**2*.35);g.rotate(-.035);
  b(-w/2+5,-4,w,53,'#080723');b(-w/2,-10,w,53,i===3?'#c8ff69':'#feefba');
  text(str,0,2,4,'#1d123d')
 }
 g.restore()
}
globalThis.Game={init,seek,step,draw,status,caption}
})();
