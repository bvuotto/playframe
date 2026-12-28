// FOR YOUR OWN TRUSTED GAME SOURCES ONLY. Executes your JS as a Node program.
// node render.cjs games/flux output-folder [replay.json]
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const [src,target,custom]=process.argv.slice(2);
if(!target)throw Error('node render.cjs source-folder new-output-folder [replay.json]');
const {createCanvas}=require('@napi-rs/canvas');
globalThis.OffscreenCanvas=function(w,h){return createCanvas(w,h)};
const root=path.resolve(src),out=path.resolve(target);
const read=f=>fs.readFileSync(f);
const config=JSON.parse(read(path.join(root,'game.json')));
const data=JSON.parse(read(custom||path.join(root,'files/data.json')));
if(custom&&Number.isInteger(data.frames))config.frames=data.frames;
const {width,height,frames,fps}=config;
if(fps!==30||!Number.isInteger(frames)||frames<1||frames>5400||!Number.isInteger(width)||!Number.isInteger(height)||width<120||height<120||width>1920||height>1920||width*height>2073600)throw Error('Invalid video format.');
require('./format.js');
const build=require('./build.cjs');
const files=Object.create(null),assets=Object.create(null);
for(const name of fs.readdirSync(path.join(root,'files')).sort()){
 if(name==='video.webm')continue;
 files[name]=read(path.join(root,'files',name));
 if(!['game.js','data.json','loop.mp3'].includes(name))assets[name]=Uint8Array.from(files[name]).buffer
}
files['data.json']=Buffer.from(JSON.stringify(data));
let music=path.join(root,'files','loop.mp3');
if(!files['loop.mp3']&&['flux','orbit'].some(name=>root===path.join(__dirname,'games',name))){
 music=path.join(__dirname,'assets','Soundtrack.mp3');
 files['loop.mp3']=read(music)
}
require(path.join(root,'files/game.js'));
fs.mkdirSync(out);
const video=path.join(out,'video.mp4');
async function render(){
 await Game.init(data,assets);
 const board=createCanvas(width,height),g=board.getContext('2d');
 const audio=files['loop.mp3']?['-stream_loop','-1','-i',music,'-c:a','aac','-b:a','144k','-af','volume=0.94']:['-an'];
 const ff=cp.spawn('ffmpeg',['-v','error','-f','rawvideo','-s',width+'x'+height,'-pix_fmt','rgba','-r','30','-i','-',...audio,'-t',String(frames/30),'-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-threads','4','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-g','30','-movflags','+faststart',video],{stdio:['pipe','ignore','inherit']});
 const done=new Promise((resolve,reject)=>{ff.on('error',reject);ff.on('close',n=>n===0?resolve():reject(Error('FFmpeg '+n)))});
 ff.stdin.on('error',()=>{});
 try{
  for(let i=0;i<frames;i++){
   await Game.seek(i);Game.draw(g);Game.caption?.(g);
   if(!ff.stdin.write(Buffer.from(board.data())))await Promise.race([new Promise(resolve=>ff.stdin.once('drain',resolve)),done])
  }
  ff.stdin.end();await done;
 }catch(e){ff.kill();throw e}
 const output=path.join(out,'Game.pvid');
 fs.writeFileSync(output,PVID.pack(read(video),config,files));
 fs.writeFileSync(path.join(out,'index.html'),build([output]));
 console.log(out,'• video.mp4 + Game.pvid + index.html')
}
render().catch(e=>{console.error(e.message);process.exitCode=1})
