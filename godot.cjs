/** PlayFrame export helper. Node 20+. No npm runtime dependencies. */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),z=require('node:zlib'),os=require('node:os');
require('./format.js');
const build=require('./build.cjs'),args=process.argv.slice(2),opt={};
for(let i=1;i<args.length;i+=2)opt[args[i].slice(2)]=args[i+1];
function status(t){console.log(t);if(opt.status)fs.writeFileSync(opt.status,t)}
const bin=opt.godot||'godot',ff=opt.ffmpeg||'ffmpeg',probe=opt.ffprobe||'ffprobe';
function run(cmd,params,flags={}){
 const result=cp.spawnSync(cmd,params,{encoding:'utf8',maxBuffer:16*1024*1024,windowsHide:true,timeout:1200000,...flags});
 if(result.error)throw result.error;
 let log=(result.stdout+'\n'+result.stderr).replace(/\x1B\[[0-9;]*m/g,'');
 if(result.status!==0||log.includes('SCRIPT ERROR:'))throw Error(path.basename(cmd)+' — '+log.slice(-1800));
 return result.stdout
}
const read=p=>fs.readFileSync(p);
function info(f){
 const meta=JSON.parse(run(probe,['-v','error','-show_streams','-show_format','-of','json',f]));
 const stream=meta.streams.find(t=>t.codec_type==='video');
 if(!stream)throw Error('No video stream found.');
 return {stream,seconds:Number(stream.duration||meta.format.duration),audio:meta.streams.some(s=>s.codec_type==='audio')}
}
function exportProject(){
 if(args[0]!=='export'||!opt.project||!opt.out)throw Error('node godot.cjs export --project PROJECT_DIR --out OUTPUT_DIR [--preset Web] [--seconds 12] [--video trailer.mp4] [--music loop.mp3] [--compact yes] [--sync yes] [--runtime shared|bundled]');
 const useShared=(opt.runtime||'shared')==='shared';
 if(!useShared&&opt.runtime!=='bundled')throw Error('Use --runtime shared or --runtime bundled.');
 const project=fs.realpathSync(opt.project);
 const root=path.resolve(opt.out);
 const seconds=Number(opt.seconds||12),frames=Math.round(seconds*30),compact=opt.compact!=='no',sync=opt.sync!=='no';
 const preset=opt.preset||'Web',cfg=read(path.join(project,'project.godot')).toString();
 const title=String(opt.title||cfg.match(/config\/name="([^"]+)"/)?.[1]||'PlayFrame').trim().slice(0,48);
 const name=title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').slice(0,48)||'Game';
 if(!Number.isFinite(seconds)||seconds<1||seconds>180)throw Error('Duration must be between 1 and 180 seconds.');
 if(!/^PlayFrameBridge="\*res:\/\/addons\/playframe\/bridge\.gd"/m.test(cfg))throw Error('Enable the plugin and save the project before exporting.');
 if(opt.base&&(!opt.base.startsWith('https://')||!opt.base.endsWith('/')))throw Error('Use an HTTPS URL with a trailing slash.');
 const presets=read(path.join(project,'export_presets.cfg')).toString().split(/(?=^\[preset\.\d+\]\s*$)/m);
 const match=presets.find(p=>p.match(/^name="([^"]+)"/m)?.[1]===preset);
 if(!match||!match.includes('platform="Web"'))throw Error('Create a Web export preset named '+preset+'.');
 if(/variant\/(thread_support|extensions_support)=true/.test(match))throw Error('Disable threads and GDExtension in the Web preset.');
 if(/progressive_web_app\/enabled=true/.test(match))throw Error('Disable progressive web app support in this preset.');
 const rel=path.relative(project,root);
 if(!rel||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Choose an output folder outside the project.');
 fs.mkdirSync(root,{recursive:true});
 let dest=path.join(root,name);if(fs.existsSync(dest))dest=path.join(root,name+'-'+Date.now());
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'playframe-'));
 const destTemp=path.join(work,'output');fs.mkdirSync(destTemp);
 const target=f=>path.join(destTemp,f),tmp=f=>path.join(work,f);
 try{
  status('RUNNING Checking Godot, FFmpeg, and the Web preset…');
  const version=run(bin,['--version']).trim();run(ff,['-version']);run(probe,['-version']);
  if(!version.startsWith('4.'))throw Error('Use Godot 4.x.');
  const common=['--headless','--path',project];
  run(bin,[...common,'--import']);
  status('RUNNING Exporting a release build…');
  run(bin,[...common,'--export-release',preset,tmp('game.html')]);
  const shell=read(tmp('game.html')).toString();
  if(/GODOT_THREADS_ENABLED\s*=\s*true/.test(shell))throw Error('Use the single-threaded export template.');
  const src=opt.video?path.resolve(opt.video):null;
  if(!src){
   status('RUNNING Capturing '+frames+' frames from the scene…');
   const logs=run(bin,['--path',project,'--audio-driver','Dummy','--fixed-fps','30','--disable-vsync','--script',path.resolve(__dirname,'capture.gd'),'--',work,String(frames),sync?'yes':'no']);
   if(!logs.includes('PLAYFRAME_CAPTURE_OK'))throw Error('Recording stopped before all frames were captured.');
  }
  status('RUNNING Encoding the H.264 preview…');
  const video=target('video.mp4'),music=opt.music?path.resolve(opt.music):null;
  const va=src?['-i',src]:['-framerate','30','-i',tmp('%05d.png')];
  const original=src?info(src):null;
  if(music)va.push('-stream_loop','-1','-i',music);
  va.push('-map','0:v:0');
  if(original?.audio)va.push('-map','0:a:0');else if(music)va.push('-map','1:a:0');else va.push('-an');
  const dur=Math.min(seconds,original?.seconds||seconds);
  const scale=compact?"scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos" :'pad=ceil(iw/2)*2:ceil(ih/2)*2';
  run(ff,['-hide_banner','-v','error',...va,'-t',String(dur),'-vf','fps=30,'+scale,'-pix_fmt','yuv420p','-c:v','libx264','-crf',compact?'25':'18','-g','45','-preset','fast','-threads','4','-c:a','aac','-b:a',compact?'80k':'160k','-movflags','+faststart',video]);
  const {stream}=info(video),count=Number(stream.nb_frames);
  if(Math.abs(count-dur*30)>1)throw Error('The recording has an unexpected duration.');
  status('RUNNING Packaging the runtime, assets, and code…');
  const files={},parts=[];
  const rawNames=['game.js','game.wasm','game.pck','game.audio.worklet.js','game.audio.position.worklet.js'];
  for(const n of rawNames){
   if(!fs.existsSync(tmp(n))&&n.includes('worklet'))continue;
   const raw=read(tmp(n));
   if(raw.length>(n==='game.js'?4194304:134217728))throw Error('File exceeds the size limit for this profile: '+n);
   const body=compact?z.gzipSync(raw,{level:9}):raw;
   files[n+(compact?'.gz':'')]=body;parts.push({file:n,raw:raw.length,packed:body.length})
  }
  if(music){
   run(ff,['-v','error','-i',music,'-t','180','-vn','-c:a','libmp3lame','-b:a',compact?'80k':'160k',tmp('bg.mp3')]);
   files['loop.mp3']=read(tmp('bg.mp3'))
  }
  const companion=opt.lite?path.resolve(opt.lite):path.join(project,'playframe','lite.js');
  if(opt.lite||fs.existsSync(companion))files['lite.js']=read(companion);
  files['Godot-LICENSE.txt']=read(path.join(__dirname,'notices','Godot-LICENSE.txt'));
  files['Godot-COPYRIGHT.txt.gz']=z.gzipSync(read(path.join(__dirname,'notices','Godot-COPYRIGHT.txt')),{level:9});
  const hint=path.join(project,'playframe','help.txt');
  const manifest={api:'godot-web/1',liteAvailable:!!files['lite.js'],godot:version,title,width:stream.width,height:stream.height,fps:30,frames:count,sync,gzip:compact,labels:['Left','Right','Up','Down','Action'],help:opt.help||(fs.existsSync(hint)?read(hint).toString().trim():'')||'Use the on-screen controls. Tap or press Space to perform an action.',tap:'action'};
  const linear=read(video),shared=require('./shared.cjs');
  const split=useShared?shared.create(manifest,files):null;
  const bytes=split?PVID.pack(linear,split.manifest,split.files):PVID.pack(linear,manifest,files);
  if(split)shared.save(target('runtimes'),split.manifest.runtime,split.engine);
  const output=target(name+'.pvid');fs.writeFileSync(output,bytes);
  const runtime=parts.reduce((a,x)=>a+x.raw,0),reduced=parts.reduce((a,x)=>a+x.packed,0);
  const lite=PVID.lite(PVID.parse(bytes));
  if(lite)fs.writeFileSync(target(name+'_Lite.pvid'),lite);
  const report={mode:useShared?'shared':'bundled',engineBytes:split?.engine.length||0,runtimeId:split?.manifest.runtime||null,liteBytes:lite?.length||0,title,version,frames:count,compact,sync,parts,runtimeBefore:runtime,runtimeAfter:reduced,runtimeReductionPercent:(100*(1-reduced/runtime)).toFixed(2),linearVideo:linear.length,loop:files['loop.mp3']?.length||0,packageBytes:bytes.length,uncompressedEquivalentBytes:bytes.length+(split?.engine.length||0)+runtime-reduced};
  fs.writeFileSync(target('sizes.json'),JSON.stringify(report,null,2));
  status('RUNNING Generating the HTML player and embed code…');
  fs.writeFileSync(target('player.html'),build([output]));
  process.env.PLAYFRAME_FFMPEG=ff;
  run(process.execPath,[path.join(__dirname,'embed.cjs'),output,opt.base||'--relative',target('site'),...(opt.profile?[opt.profile]:[])]);
  fs.cpSync(destTemp,dest,{recursive:true,errorOnExist:true,force:false});
  status('OK '+dest+' • '+(bytes.length/1048576).toFixed(2)+' MiB')
 }finally{fs.rmSync(work,{recursive:true,force:true})}
}
try{exportProject()}catch(e){status('ERROR '+e.message);process.exitCode=1}
