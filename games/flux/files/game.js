// Flux game for PlayFrame. Standalone Worker entry. Canvas coordinates 540x960.
(function(root) {
'use strict';
// Flux 1.0 — independent, deterministic simulation. All mutable data lives in s.
// One input per 1/30 second. Snapshots survive JSON serialization.
(function (root) {
  'use strict';
  const W = 10, H = 18;
  const templates = [
    [],
    [[0,0],[1,0],[2,0],[3,0]],
    [[0,0],[1,0],[0,1],[1,1]],
    [[1,0],[0,1],[1,1],[2,1]],
    [[2,0],[0,1],[1,1],[2,1]],
    [[0,0],[0,1],[1,1],[2,1]],
    [[1,0],[2,0],[0,1],[1,1]],
    [[0,0],[1,0],[1,1],[2,1]]
  ];
  const shape = c => templates[c].map(point => point.slice());
  const width = cells => 1 + Math.max(...cells.map(p => p[0]));
  const rotate = cells => {
    const maxY = Math.max(...cells.map(p => p[1]));
    return cells.map(([x, y]) => [maxY-y, x]);
  };
  const blank = () => Array(W).fill(0);

  function draw(s) {
    if (!s.bag.length) {
      s.bag = [1,2,3,4,5,6,7];
      for (let i = 6; i > 0; --i) {
        s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
        const j = Math.floor((s.seed / 4294967296) * (i+1));
        [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]];
      }
    }
    return s.bag.pop();
  }
  function valid(s, x, y, cells = s.piece.cells) {
    return cells.every(([a,b]) => x+a >= 0 && x+a < W &&
      y+b >= 0 && y+b < H && !s.board[y+b][x+a]);
  }
  function spawn(s) {
    const c = s.next.shift(), cells = shape(c);
    s.next.push(draw(s));
    s.piece = {x: Math.floor((W-width(cells))/2), y: 0, c, cells};
    s.gravity = s.floor = s.resets = 0;
    s.over = !valid(s, s.piece.x, 0);
  }
  function initial() {
    const s = {
      frame: 0, seed: 0x4b17726, bag: [2,4,6,7], next: [3,1,5],
      board: Array.from({length: H-9}, blank).concat([
        '0000000004',
        '0000666004',
        '2200377044',
        '2233377046',
        '4443355066',
        '4076611552',
        '7766011222',
        '3322401555',
        '3022441115'
      ].map(row => Array.from(row, Number))),
      score: 1240, lines: 8, combo: 0, over: false, flash: [], flashTicks: 0
    };
    spawn(s);
    s.piece.y = 3;
    return s;
  }
  function ghost(s) {
    const p = s.piece;
    let y = p.y;
    while (valid(s, p.x, y+1)) ++y;
    return y;
  }
  function lock(s) {
    const p = s.piece;
    for (const [a,b] of p.cells) s.board[p.y+b][p.x+a] = p.c;
    const rows = [];
    s.board = s.board.filter((row, i) => {
      if (!row.every(Boolean)) return true;
      rows.push(i);
      return false;
    });
    if (rows.length) {
      while (s.board.length < H) s.board.unshift(blank());
      s.flash = rows;
      s.flashTicks = 10;
      s.lines += rows.length;
      ++s.combo;
      s.score += 100 * rows.length ** 2 + 50 * (s.combo-1);
    } else s.combo = 0;
    spawn(s);
  }
  function step(s, action = '') {
    if (s.over) return s;
    ++s.frame;
    if (s.flashTicks && --s.flashTicks === 0) s.flash = [];
    const p = s.piece;
    if (action === 'drop') {
      const y = ghost(s);
      s.score += (y-p.y)*2;
      p.y = y;
      lock(s);
      return s;
    }
    let moved = false;
    if (action === 'left' || action === 'right') {
      const x = p.x + (action === 'left' ? -1 : 1);
      if (valid(s, x, p.y)) { p.x = x; moved = true; }
    } else if (action === 'rotate' && p.c !== 2) {
      const cells = rotate(p.cells);
      for (const [dx,dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1],[0,-2],[0,-3]]) {
        if (valid(s, p.x+dx, p.y+dy, cells)) {
          p.x += dx; p.y += dy; p.cells = cells; moved = true; break;
        }
      }
    }
    if (moved && s.floor && s.resets < 8) { s.floor = 0; ++s.resets; }
    const interval = Math.max(6, 21 - Math.floor(s.lines/5));
    if (++s.gravity >= interval || action === 'down') {
      s.gravity = 0;
      if (valid(s, p.x, p.y+1)) {
        ++p.y;
        if (action === 'down') ++s.score;
      }
    }
    if (valid(s, p.x, p.y+1)) s.floor = 0;
    else if (++s.floor >= 14) lock(s);
    return s;
  }
  root.Flux = {initial,step,shape,ghost};
})(globalThis);
// Flux, common vector-free board renderer. One logical cell is 60 pixels.
(function(){
const colors=[null,
 ['#3deaff','#b7ffff','#0fb5da','#13758f'],
 ['#ffdb46','#fff69f','#fda927','#bd691b'],
 ['#ac72ff','#debaff','#8847f6','#5831ae'],
 ['#ff903a','#ffd28b','#ff6523','#c54020'],
 ['#5689ff','#a5cfff','#3862fa','#283fab'],
 ['#68f997','#bbffcb','#26d781','#11946e'],
 ['#ff568e','#ffacc8','#f43171','#ac235a']
];
function tile(g,x,y,c,ghost=false) {
 const [base,light,mid,shade]=colors[c];
 function box(a,b,w,h,color){g.fillStyle=color;g.fillRect(x+a,y+b,w,h)}
 if(ghost){
  g.fillStyle=base+'14';g.fillRect(x+3,y+3,54,54);
  g.strokeStyle=base+'b8';g.lineWidth=3;g.strokeRect(x+3.5,y+3.5,53,53);return
 }
 box(1,1,58,58,shade);box(1,1,58,51,mid);
 box(1,1,58,7,light);box(1,7,6,44,base);box(7,8,44,38,base);
 box(7,8,8,5,light);box(7,46,44,6,mid);
 box(53,8,5,41,shade+'44');box(2,52,5,3,mid)
}
function draw(g,s) {
 g.fillStyle='#100f23';g.fillRect(0,0,600,1080);
 for(let j=0;j<18;j++)for(let i=0;i<10;i++){
  g.fillStyle='#1e1b37';g.fillRect(i*60,j*60,60,2);g.fillRect(i*60,j*60,2,60);
  g.fillStyle='#352c50';g.fillRect(i*60,j*60,3,3);
  if(s.board[j][i])tile(g,i*60,j*60,s.board[j][i])
 }
 const p=s.piece;
 if(p&&!s.over){
  const gy=Flux.ghost(s);
  for (const [x,y] of p.cells)tile(g,(x+p.x)*60,(y+gy)*60,p.c,true);
  for (const [x,y] of p.cells)tile(g,(x+p.x)*60,(y+p.y)*60,p.c)
 }
 if(s.flashTicks>0){
  g.globalAlpha=s.flashTicks/10;
  for(let y of s.flash){g.fillStyle='#fff';g.fillRect(0,y*60,600,60)}
  g.globalAlpha=1
 }
}
function preview(g,c){
 const cells=Flux.shape(c);
 const xs=cells.map(v=>v[0]),ys=cells.map(v=>v[1]);
 const dx=90-30*(Math.max(...xs)+Math.min(...xs)),dy=30-30*(Math.max(...ys)+Math.min(...ys));
 g.clearRect(0,0,240,120);
 for(let [x,y] of cells)tile(g,dx+60*x,dy+60*y,c);
}
globalThis.Art={draw,preview}
})();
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

function wordmark(g){
 const glyphs=[
 ['1111111','1111111','1100000','1111110','1111110','1100000','1100000','1100000','1100000'],
 ['1100000','1100000','1100000','1100000','1100000','1100000','1100000','1111111','1111111'],
 ['1100011','1100011','1100011','1100011','1100011','1100011','1100011','1111111','0111110'],
 ['1100011','1100011','0110110','0011100','0011100','0011100','0110110','1100011','1100011']
 ];
 g.transform(1,0,-.21,1,17,5);
 function run(y,paint,w){
  g.fillStyle=paint;
  glyphs.forEach((a,k)=>a.forEach((row,r)=>[...row].forEach((c,i)=>{
   if(c==='1')g.fillRect(32*k+i*4-w,r*4+y-w,4+2*w,4+2*w)
  })))
 }
 run(8,'#170c3a',3);run(0,'#1b0c37',3);run(7,'#7a29c4',0);run(4,'#c747eb',0);
 const grd=g.createLinearGradient(0,0,0,36);
 for(const [t,c] of [[0,'#ffffff'],[.42,'#ffeafa'],[.44,'#dfbcff'],[1,'#ac81ff']])grd.addColorStop(t,c);
 run(0,grd,0);
}

const colors={lime:'#c5ff59',faint:'#d7c9ff',milk:'#fffcff',ink:'#130d31'};
const cmds=['','left','right','rotate','down','drop'];
const codes=['','left','right','up','down','action'];
let track,s,log,sfx,base,mini,headline,lastClear;
const box=(g,x,y,w,h,r,c)=>{
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
};
function type(g,str,x,y,size,color,max=300) {
 g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px sans-serif';g.fillStyle=color;g.fillText(str,x,y,max);
}
function star(g,x,y,d,c) {
 g.fillStyle=c;
 g.fillRect(x-d*.15,y-d,d*.3,d*2);g.fillRect(x-d,y-d*.15,d*2,d*.3);g.fillRect(x-d*.4,y-d*.4,d*.8,d*.8);
}
function initArt(){
 const sky=new OffscreenCanvas(220,336);
 sunset(sky,540,960);
 base=new OffscreenCanvas(540,960);
 mini=new OffscreenCanvas(240,120);
 const b=base.getContext('2d');
 b.imageSmoothingEnabled=false;b.drawImage(sky,0,0,540,960);
 const grad=b.createLinearGradient(0,0,0,960);
 for(const [a,v] of [[0,'#0c042499'],[.28,'#412ba100'],[.65,'#34178300'],[1,'#06031ec9']])grad.addColorStop(a,v);
 b.fillStyle=grad;b.fillRect(0,0,540,960);
 b.shadowBlur=24;b.shadowColor='#aa60ff';box(b,82,172,376,664,11,'#10072e');b.shadowBlur=0;
 box(b,84,174,372,660,8,'#d4b4ff');box(b,86.5,176.5,367,655,6,colors.ink);
 headline=new OffscreenCanvas(540,166);headline.getContext('2d').drawImage(base,0,0);
 b.save();b.translate(122,9);b.scale(2,2);wordmark(b);b.restore();
 box(b,64,855,412,76,16,'#110c29eb');
 type(b,'SCORE',139,876,17,colors.faint);
 type(b,'LINES',271,876,17,colors.faint);
 type(b,'NEXT',400,876,17,colors.faint);
 b.fillStyle='#4a4368';for(const x of [207,333])b.fillRect(x,870,2,44);
}
function init(data){
 if(!data||data.fps!==30||data.runtime!=='flux-1'||!Number.isInteger(data.start)||data.start<0||data.start>3600||
 !Number.isInteger(data.frames)||data.frames<1||data.frames>3600||typeof data.inputs!=='string'||
 data.inputs.length!==data.start+data.frames||/[^0-5]/.test(data.inputs))throw Error('Incompatible Flux replay.');
 track=data;
 if(!base)initArt();
 seek(0)
}
function tick(code){
 const p=s.piece,x=p.x,lines=s.lines,score=s.score;
 Flux.step(s,cmds[code]);
 if(log.length<4201)log+=String(code);
 if(s.lines>lines){
  lastClear={frame:s.frame,delta:s.score-score};sfx='clear'
 }else if(s.piece!==p)sfx='lock';
 else if(code===3&&p.c!==2)sfx='rotate';
 else if(p.x!==x)sfx='move'
}
function seek(frame){
 const end=track.start+Math.min(track.frames-1,Math.max(0,Math.floor(frame)));
 s=Flux.initial();log='';lastClear=null;
 for(let i=0;i<end;i++){
  if(s.over)throw Error('The replay continues after the game ends.');
  tick(Number(track.inputs[i]))
 }
 sfx=''
}
function step(command){
 sfx='';
 if(!s.over)tick(Math.max(0,codes.indexOf(command)))
}
function draw(g){
 const i=s.frame-track.start;
 g.save();
 g.drawImage(base,0,0);
 for(let j=0;j<23;j++){
  const x=j%2?42+(j*93)%96:944+(j*51)%91,y=((j*523+1920-i*1.4)%1920+1920)%1920;
  star(g,x/2,y/2,2+3*(1+Math.sin(i*.097+j)),j%3?'#ffecfb':'#caf8ff')
 }
 g.save();g.translate(90,180);g.scale(.6,.6);Art.draw(g,s);g.restore();
 const won=s.score>=3000,level=1+Math.floor(s.lines/5);
 type(g,won?'GOAL REACHED':'GOAL  3,000',167,126,18,colors.lime,151);
 type(g,'LEVEL '+String(level).padStart(2,'0'),395,126,18,colors.milk,108);
 box(g,91,144,358,9,4,'#130d31');
 box(g,91,144,358*Math.min(s.score/3000,1),9,4,colors.lime);
 if(lastClear&&s.frame-lastClear.frame<25){
  const u=(s.frame-lastClear.frame)/25;
  g.save();
  g.globalAlpha=Math.min(1,(1-u)*3);g.translate(270,530-u*100);
  g.rotate(-.08);g.textAlign='center';g.textBaseline='middle';
  g.font='bold italic 59px sans-serif';g.strokeStyle=colors.ink;g.lineWidth=12;g.lineJoin='round';
  g.strokeText('+'+lastClear.delta,0,0);g.fillStyle=colors.lime;g.fillText('+'+lastClear.delta,0,0);
  g.restore();
  for(let j=0;j<30;j++){
   const x=270+(j%2?1:-1)*(130+120*u+Math.sin(j)*25),y=560+Math.cos(j*7.19)*145*u+115*u*u;
   star(g,x,y,6.5*(1-u),[colors.lime,'#ff59ab','#78ebff'][j%3])
  }
 }
 type(g,String(s.score).replace(/(\d)(\d{3})$/,'$1,$2'),139,905,34,colors.lime,121);
 type(g,String(s.lines),271,905,34,colors.milk,106);
 Art.preview(mini.getContext('2d'),s.next[0]);g.drawImage(mini,368,889,64,32);
 g.restore()
}
function status(){
 const answer={score:s.score,over:s.over};
 if(sfx)answer.sfx=sfx;
 return answer;
}
function replay(){
 if(!log.length||log.length>4200)return null;
 const frames=Math.min(log.length,600);
 return {title:'Flux',runtime:'flux-1',layout:'reel-1',fps:30,width:1080,height:1920,start:log.length-frames,frames,inputs:log}
}
// The renderer calls caption() after draw(). The interactive game keeps its HUD.
const captions=[
 ['CAN YOU SCORE','3,000 POINTS?'],
 ['SEE THAT GAP','ON THE RIGHT?'],
 ['ONE PIECE','CHANGES IT ALL.'],
 ['WHERE WOULD','YOU DROP IT?'],
 ['THIS VIDEO','IS PLAYABLE.'],
 ['TAKE','CONTROL!'],
 ['NOW IT’S','YOUR TURN!']
];
function caption(g){
 const i=s.frame-track.start,k=Math.floor(i/90)%captions.length,n=i%90;
 const [first,second]=captions[k];
 const enter=Math.max(0,1-n/8),exit=k===6?0:Math.max(0,(n-84)/6);
 g.save();
 g.drawImage(headline,0,0);
 g.translate(270+20*(k%2?1:-1)*(enter**3-exit**2),91);
 g.rotate(-.043+.005*Math.sin(i*.13));
 const pop=1+.04*Math.sin(n*.62)*Math.exp(-n*.09)-.1*enter;
 g.scale(pop,pop);
 g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
 g.font='bold italic 52px "Barlow Condensed", sans-serif';
 g.lineWidth=10;g.strokeStyle=colors.ink;g.strokeText(first,0,-31,416);
 g.fillStyle='#9352d8';g.fillText(first,0,-31,416);
 g.lineWidth=4;g.strokeText(first,0,-35,416);
 g.fillStyle=colors.milk;g.fillText(first,0,-35,416);
 g.font='bold italic 61px "Barlow Condensed", sans-serif';
 const width=Math.min(404,g.measureText(second).width)+38;
 g.save();g.transform(1,0,-.14,1,0,0);
 box(g,-width/2+4,1,width,64,4,'#0a022b');
 box(g,-width/2,-5,width,64,4,colors.lime);
 g.restore();
 g.fillStyle=colors.ink;g.fillText(second,0,26,width-24);
 star(g,-width/2-13,5,8,'#ffef9e');star(g,width/2+9,38,10,colors.milk);
 g.restore()
}
root.Game={init,seek,step,draw,status,replay,caption};
})(globalThis);
