// Procedural pixel landscape. Draw at low resolution, scale with nearest neighbor.
function sunset(canvas,w,h){
 let seed=74281;
 function rnd(){seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296}
 const W=canvas.width=Math.max(220,Math.round(336*w/h)),H=canvas.height=336;
 const ctx=canvas.getContext('2d'),horizon=212, sx=Math.round(W*.135), sy=161,r=Math.min(33,Math.round(W*.062));
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),Math.round(w),Math.round(h))};
 function grad(y,y2,...stops){let g=ctx.createLinearGradient(0,y,0,y2);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g}
 rect(0,0,W,212,grad(0,210,'#100e29','#231455','#4c2892','#9341be','#fa699e','#ffaf74'));
 let glow=ctx.createRadialGradient(sx,sy,4,sx,sy,143);
 glow.addColorStop(0,'#ff904dec');glow.addColorStop(0.47,'#ff5f7e63');glow.addColorStop(1,'#fb418100');
 rect(0,0,W,horizon,glow);
 for(let i=0;i<W*.47;i++){
  let x=rnd()*W,y=rnd()*149,bright=rnd();
  ctx.globalAlpha=(1-y/190)*(.42+rnd()*.58);
  rect(x,y,1,1,bright>.4?'#ffdcf0':'#aab5ff');
  if(bright>.966){ctx.globalAlpha*=.66;rect(x-1,y,3,1,'#ffcefe');rect(x,y-2,1,5,'#e7e2ff')}
 }
 ctx.globalAlpha=1;
 for(let [a,b] of [[.21,35],[.054,101],[.73,58],[.95,92],[.84,23]]){
  let x=a*W;rect(x-2,b,5,1,'#efb6ff');rect(x,b-3,1,7,'#f0ceff');rect(x-1,b-1,3,3,'#e990ff65');rect(x,b,1,1,'white')
 }
 for(let [a,b] of [[.115,67],[.866,85],[.655,27]]){
  for(let i=0;i<21;i++){ctx.globalAlpha=1-i/21;rect(a*W+i,b-i/2,1,1,i<3?'#ffe2d2':'#c5b4ff')}
  ctx.globalAlpha=1
 }
 const sun=grad(sy-r,sy+r,'#fff9ad','#ffd470','#ff757a');
 for(let y=-r;y<=r;y++){
  if(y>0&&y%6<1+Math.floor(y/15))continue;
  let hw=Math.round(Math.sqrt(r*r-y*y));rect(sx-hw,sy+y,hw*2,1,sun)
 }
 function cloud(x,y,span,high,color,edge){
  let m=Array.from({length:10},()=>[rnd(),rnd()*.26,rnd()]);
  for(let i=0;i<span;i+=2){
   let t=i/span,peak=0;
   for(let [center,radius,size] of m)peak=Math.max(peak,Math.sqrt(Math.max(0,radius*radius-(center-t)**2))*size*6);
   let height=2*Math.round(high*peak*Math.sin(t*Math.PI)/2);
   if(height){rect(x+i,y-height,2,height,color);rect(x+i,y-1,2,1,edge)}
  }
  for(let j=0;j<7;j++)rect(x+rnd()*span-6,y+rnd()*6,3+rnd()*14,1,edge)
 }
 cloud(-29,106,106,16,'#7739a3','#d05cc3');
 cloud(.74*W,124,130,15,'#8d43ae','#fa79bb');
 cloud(.86*W,114,122,20,'#67339e','#ad54bb');
 cloud(-24,152,76,7,'#f78199','#ffaea1');
 cloud(sx+9,144,112,9,'#ee6ca4','#ffaa9b');
 cloud(.62*W,156,195,11,'#ea64a6','#ff99a0');
 function ridge(points,base,high,rough,trees=0){
  let k=0,noise=0;
  for(let x=0;x<W;x++){
   const t=x/W;
   while(points[k+1][0]<t)k++;
   const [a,y]=points[k],[b,z]=points[k+1];
   noise=noise*.86+(rnd()-.5)*rough;
   let yy=Math.floor(y+(z-y)*(t-a)/(b-a)+noise);
   rect(x,yy,1,horizon-yy,base);
   if(high&&z>y){
    const d=(t-a)/(b-a);
    if(rnd()<.86)rect(x,yy,1,Math.max(1,(1-d)*13*rnd()),high)
   }
   if(trees&&rnd()<.62)pine(x,yy+2,trees*(.3+rnd()),base)
  }
 }
 function pine(x,y,h,c,light){
  h=Math.floor(h);rect(x,y-h,Math.ceil(h/42),h,c);
  for(let i=2;i<h*.89;i++){
   const width=i*.2*((i%(h*.15))/(h*.15)*.6+.4);
   let l=Math.round(width*(.7+rnd()*.55)),r=Math.round(width*(.66+rnd()*.6));
   rect(x-l,y-h+i,r+l+1,1,c);
   if(light&&rnd()<.46)rect(x>W/2?x-l:x+r,y-h+i,Math.max(1,l/4),1,light)
  }
 }
 ridge([[0,147],[.04,159],[.107,185],[.18,167],[.2,171],[.26,144],[.42,185],[.56,159],[.68,171],[.74,152],[.78,159],[.858,132],[.91,158],[.936,153],[1,183]],'#854092','#bd509b',3);
 ridge([[0,148],[.06,178],[.13,193],[.235,167],[.3,181],[.54,191],[.72,177],[.812,193],[.933,149],[1,167]],'#572e82','#793c95',2.8);
 ridge([[0,171],[.05,186],[.15,208],[.33,181],[.55,201],[.7,199],[.825,205],[.95,182],[1,161]],'#381e6c',null,1.5,5);
 ridge([[0,190],[.076,207],[.166,212],[.44,196],[.62,210],[.86,212],[.97,192],[1,185]],'#221747',null,.9,8);
 rect(0,horizon,W,H-horizon,grad(212,310,'#ee69ad','#8347be','#48319c','#231251'));
 for(let i=0;i<1400;i++){
  const x=rnd()*W,y=212+rnd()*95;
  rect(x,y,1+rnd()*18,1,rnd()<.56?'#321f693b':'#ffb9eb34')
 }
 for(let i=0;i<170;i++){
  let y=212+rnd()**1.6*63,dx=(rnd()-.5)*(y-155);
  rect(sx+dx-6,y,3+rnd()*15,1,Math.abs(dx)<12?'#ffd083ab':'#ff89a881')
 }
 for(let side=0;side<2;side++){
  ctx.save();if(side){ctx.translate(W,0);ctx.scale(-1,1)}
  for(let j=0;j<3;j++){
   let n=W*[.11,.24,.51][j],c=['#1e1047','#170e39','#0d0a24'][j];
   for(let i=0;i<n;i++){
    let y=[213,249,288][j]+Math.sin(i/25)*4+(i/n-.5)*[12,37,42][j]+rnd()*3;
    rect(i,y,1,H-y,c);
    if(i<n*.82&&rnd()<.17)pine(i,y+1,(1-i/n)*[37,90,47][j]*(.42+rnd()),c);
    if(rnd()<.14)rect(i,y+2,2+rnd()*9,1,j===2?'#241349':'#42206b')
   }
  }
  for(let [xx,ht,y] of [[.005,143,245],[.046,103,249],[.091,68,261],[.163,34,285],[.22,23,303]]){
   pine(W*xx,y,ht*(.84+rnd()*.35),'#0d0a24','#29144c')
  }
  for(let i=0;i<W*.28;i++){
   let x=rnd()*W*.44,y=225+Math.sqrt(x/W)*120+rnd()*43;
   rect(x,y,1+rnd()*3,1,rnd()<.6?'#462270':'#27154b')
  }
  ctx.restore()
 }
}
