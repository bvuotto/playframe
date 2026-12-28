// Lumen runs on Canvas 2D when WebGL 2 is unavailable.
// The simulation matches lumen.gd at 30 Hz and draws all artwork locally.
(function(){
'use strict';
const {PI,sin,cos,abs,min,max,floor,sign}=Math,TAU=2*PI;
const C=[488,368,550,405,522,340,452,560,395],X=148;
const SKY='#77fbff',GOLD='#ffdc68',INK='#061435',WHITE='#edffff';
let tick,depth,speed,lives,pearls,lastPearl,burst,hit,pulse,sfx,g;
const center=i=>C[i%C.length],gate=i=>356+280*i-tick*4;
const first=()=>max(0,floor((tick*4-356)/280)),mod=(v,r)=>((v%r)+r)%r;
function seek(frame){
 tick=0;depth=482;speed=-4;lives=3;pearls=0;lastPearl=-1;burst=hit=pulse=-100;
 for(let i=0;i<min(359,frame);i++){
  const p=max(0,(tick+6-52)/70),j=floor(p);
  const target=center(j)+(center(j+1)-center(j))*(p-j);
  advance(speed>=-.7&&depth>=target+25)
 }
 sfx=''
}
function advance(boost){
 sfx='';tick++;
 if(boost){speed=-8.65;pulse=tick;sfx='move'}
 speed=min(8,speed+.58);depth=max(146,min(806,depth+speed));
 let danger=depth>=806||depth<=146;
 const start=first();
 for(let i=start;i<start+4;i++){
  const dx=gate(i)-X,dy=center(i)-depth;
  if(i>lastPearl&&dx*dx+dy*dy<=1764){pearls++;lastPearl=i;burst=tick;sfx='clear'}
  if(abs(dx)<44&&abs(dy)>132)danger=true
 }
 if(danger&&tick-hit>42){lives--;hit=tick;speed=depth>480?-6:6;sfx='lock'}
}
function path(pts){
 g.beginPath();g.moveTo(...pts[0]);
 for(let i=1;i<pts.length;i++)g.lineTo(...pts[i])
}
function poly(pts,c){path(pts);g.closePath();g.fillStyle=c;g.fill()}
function stroke(pts,c,w){path(pts);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function oval(x,y,w,h,c){g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill()}
function disk(x,y,r,c){oval(x,y,r,r,c)}
function arc(x,y,r,c,w,a=0,b=TAU){g.beginPath();g.arc(x,y,r,a,b);g.lineWidth=w;g.strokeStyle=c;g.stroke()}
function glow(x,y,r,c){
 const col=c.slice(0,7),alpha=parseInt(c.slice(7),16);
 const halo=g.createRadialGradient(x,y,0,x,y,r);
 for(let i=0;i<=5;i++)halo.addColorStop(i/5,col+Math.round(alpha*(1-i/5)**2).toString(16).padStart(2,'0'));
 rect(x-r,y-r,r*2,r*2,halo)
}
function sparkle(x,y,r,c){
 const d=r*.18;
 poly([[x-r,y],[x-d,y-d],[x,y-r*1.35],[x+d,y-d],[x+r,y],[x+d,y+d],[x,y+r*1.35],[x-d,y+d]],c)
}
function word(txt,x,y,size,c=WHITE,bold=true){
 g.textAlign='center';g.textBaseline='alphabetic';g.font=(bold?'bold ':'')+size+'px sans-serif';
 g.fillStyle=c;g.fillText(txt,x,y,528)
}
function water(t){
 const bg=g.createLinearGradient(0,0,0,960);
 ['#062754','#0da7bd','#0c5f8f','#17295d','#100b32'].forEach((c,i)=>bg.addColorStop([0,.09,.30,.65,1][i],c));
 rect(0,0,540,960,bg);glow(370,100,370,'#84fff66f');
 const shaft=g.createLinearGradient(0,78,0,680);
 shaft.addColorStop(0,'#b2ffff2d');shaft.addColorStop(1,'#a0ffff00');
 for(let i=0;i<9;i++){
  const x=i*97+sin(i*3+t)*18,w=12+317*i%50;
  poly([[x,78],[x+w,78],[x+w-195,680],[x-260,680]],shaft)
 }
 for(let i=0;i<43;i++){
  const x=mod(i*127.8-9*t,620)-40,y=81+(i*17)%42+4*sin(i+t*1.4);
  oval(x,y,9+(i*23)%30,1.7,'#a9fbff47')
 }
 for(let k=0;k<3;k++){
  const terrain=[[-30,960]];
  for(let i=0;i<22;i++){
   const x=i*30-30,a=x+t*(13+k*17);
   terrain.push([x,570+k*106+sin(a*.012+k*8)*64+cos(a*.023)*28+sin(a*.06)*10])
  }
  terrain.push([600,960]);poly(terrain,['#163366a8','#111f4bcf','#0d153a'][k])
 }
 for(let i=0;i<11;i++){
  const x=mod(546+38*t+cos(i*3.4)*65+i*16,825)-100,y=280+47*sin(.6*t+i*1.5)+9*i;
  const n=.55+.4*sin(i*2.1),c='#04346292';
  oval(x,y,17*n,6*n,c);poly([[x-12*n,y],[x-22*n,y-6*n],[x-22*n,y+6*n]],c)
 }
 for(let i=0;i<80;i++){
  const x=mod(i*280.73-t*(6+i*759%40),560)-10,y=mod(i*286.6-t*17,820)+90,r=1+.8*sin(i*.74+t);
  if(i%8===2){arc(x,y,r+3,'#bffaff69',1.2);disk(x-1,y-2,1.2,'#bffaffe0')}
  else disk(x,y,r,'#bffaff77')
 }
}
function polyp(x,tip,dir,k){
 const base=dir>0?832:88,tall=abs(tip-base),light='#ff538d',hi='#ffb2ae';
 for(let j=0;j<5;j++){
  const r=(j-2)*16,tx=x+r,ty=tip+dir*min(tall-7,abs(r)*1.8+k*j*71%32);
  const a=[x+r*.55,base],b=[x+r*.5,base+(ty-base)*.7],c=[tx,ty+dir*18],d=[tx,ty];
  stroke([a,b,c,d],'#52165b',21);stroke([a,b,c,d],'#ba296b',13);stroke([b,c,d],light,10);
  if(j!==2){
   const px=tx+sign(r)*13,py=ty+dir*27;
   stroke([c,[px,py],[px,py-dir*12]],light,7);disk(px,py-dir*12,4,hi)
  }
  glow(tx,ty,33,'#ff4998b2');disk(tx,ty,8,light);disk(tx-1,ty-dir*2,5,hi)
 }
 for(let m=0;m<9;m++){
  const sx=x-44+(k*17+27*m)%92,sy=base-dir*((k*317+11*m)%37);
  disk(sx,sy,17+(m*21)%13,'#45154e');disk(sx-3,sy-dir*4,11,'#722063');disk(sx-6,sy-dir*11,4,light)
 }
}
function pearl(x,y,t){
 glow(x,y,68,'#ffab29da');arc(x,y,24+sin(4*t)*2,'#ffe978af',1.5);
 disk(x,y,15,'#ff813a');disk(x,y-2,14,GOLD);disk(x-2,y-4,10,'#fff5a8');disk(x-5,y-7,5,'#fff');
 sparkle(x+17,y-12,7+3*sin(6*t),WHITE)
}
function jelly(x,y,t){
 if(tick-hit<30&&tick%4<2)return;
 const d=min(1,max(0,(tick-pulse)/12)),s=sin(6*t)*2+5*(1-d),w=32+s;
 glow(x,y,110,'#00ffd782');
 for(let j=0;j<6;j++){
  const pts=[];
  for(let i=0;i<10;i++){
   const a=(j-2.5)*6+4*sin(i*.8+j+t*5)*i*.15;
   pts.push([x+a-i*1.8,y+9+(i*(3+sin(j)*.9))*d+i*1.3])
  }
  stroke(pts,j%2===0?'#55dfe5':'#6d8bff',4.7);disk(pts[9][0],pts[9][1],2.7,WHITE)
 }
 oval(x,y-2,w,28-s,'#5afde4');oval(x,y+2,w-3,22-s,'#1ecedb');oval(x,y+10,w-4,11,'#396dc6');
 for(let z=-2;z<=2;z++)disk(x+z*w*.38,y+11-z*z*1.1,7.8,'#9affed');
 oval(x-7,y-18+s,11,4,WHITE);disk(x-21,y-10+s,3,WHITE);
 for(let j=0;j<2;j++){
  const px=x-4+j*19;
  oval(px,y-1,3.8,6,INK);disk(px+1,y-3,1.4,WHITE);oval(px-6+j*12,y+5,4.2,2.4,'#ff9fe3')
 }
 arc(x+5,y+1,3.7,INK,1.8,.15,PI-.15);
 for(let j=0;j<7;j++){
  const a=mod(t*1.8+.334*j,1);
  disk(x-26-a*80,y+17+7*sin(4*t+.9*j)-speed*3*a,2.6*(1-a),'#72edffbb')
 }
}
function hud(){
 rect(0,0,540,87,'#041733');rect(0,85,540,2,'#54ede1');
 for(let i=0;i<3;i++){
  const x=34+i*31,c=i<lives?'#ff669e':'#313b61';
  disk(x-5,42,6.8,c);disk(x+5,42,6.8,c);poly([[x-11,45],[x,56],[x+11,45]],c)
 }
 word('L U M E N',270,56,35,SKY);disk(413,43,11,GOLD);disk(410,40,4,'#fff');
 word(String(pearls).padStart(3,'0'),471,56,34);
 rect(0,832,540,128,'#081430');rect(0,831,540,2,'#4261ac');
 if(lives<=0){word('DIVE OVER',270,882,31,GOLD);word('Tap to dive again',270,925,23)}
 else{word('TAP TO SWIM UP',270,887,27,SKY);word('Dodge the coral',270,922,21,WHITE,false)}
}
function draw(ctx){
 g=ctx;g.save();g.scale(g.canvas.width/540,g.canvas.height/960);g.lineJoin='round';
 const t=tick/30;
 water(t);
 for(let i=first();i<first()+5;i++){
  const x=gate(i),y=center(i);
  if(x< -82||x>622)continue;
  polyp(x,y-150,-1,i+3);polyp(x,y+150,1,i+7);
  if(i>lastPearl)pearl(x,y,t)
 }
 jelly(X,depth,t);
 if(tick-burst<25){
  const f=(tick-burst)/25;
  for(let i=0;i<9;i++){
   const a=i*TAU/9;
   sparkle(X+cos(a)*97*f,depth+sin(a)*97*f,10*(1-f),GOLD)
  }
  g.globalAlpha=1-f;word('+1',X+36,depth-38-54*f,29,GOLD);g.globalAlpha=1
 }
 hud();g.restore()
}
globalThis.Game={init(){seek(0)},seek,step(cmd){if(lives>0)advance(cmd==='action'||cmd==='up')},draw,
 status(){return {score:pearls,over:lives<=0,sfx,tick,depth,speed,lives}}};
})();
