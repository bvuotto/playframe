// node compact.cjs out/Flux.pvid slim/Flux.pvid
// Supports canvas-worker/1 games only. The compressor never loads the game code.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
require('./format.js');
function ff(args){
 const result=spawnSync('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-xerror',...args],{encoding:'utf8',maxBuffer:2**20});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error('FFmpeg failed. '+result.stderr.trim());
 return result.stdout
}
function compact(src,dest){
 if(!src||!dest)throw Error('Usage: node compact.cjs original.pvid compact.pvid');
 if(fs.existsSync(dest))throw Error('Choose a new output file.');
 if(fs.statSync(src).size>PVID.MAX)throw Error('The package exceeds the player size limit.');
 const source=fs.readFileSync(src),{manifest,files,video}=PVID.parse(source);
 if(manifest.api!=='canvas-worker/1')throw Error('For Godot demos, enable compression in the exporter.');
 const duration=String(manifest.frames/manifest.fps);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'playframe-compact-')),f=name=>path.join(tmp,name);
 try{
  fs.writeFileSync(f('input.mp4'),video);
  const scale=manifest.width*16===manifest.height*9?'540:960':manifest.height*16===manifest.width*9?'960:540':'min(960,iw):min(960,ih)'.replaceAll(',', '\\,')+':force_original_aspect_ratio=decrease:force_divisible_by=2';
  ff(['-i',f('input.mp4'),'-map','0:v:0','-map','0:a:0?','-map_metadata','-1','-map_chapters','-1',
   '-t',duration,'-vf','scale='+scale+':flags=lanczos,setsar=1,fps=30','-c:v','libx264','-threads','3','-crf','25','-preset','slow','-g','30','-pix_fmt','yuv420p','-c:a','aac','-b:a','80k','-ac','2','-movflags','+faststart',f('movie.mp4')]);
  const progress=ff(['-progress','pipe:1','-i',f('movie.mp4'),'-f','null','-']);
  const frames=Number([...progress.matchAll(/^frame=(\d+)\s*$/gm)].at(-1)?.[1]);
  if(frames!==manifest.frames)throw Error('Export canceled because the recording duration changed.');
  const reduced=Object.assign(Object.create(null),files);
  delete reduced['video.webm'];
  if(files['loop.mp3']){
   fs.writeFileSync(f('loop.mp3'),files['loop.mp3']);
   ff(['-i',f('loop.mp3'),'-map','0:a:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','80k','-ac','2',f('slim.mp3')]);
   reduced['loop.mp3']=fs.readFileSync(f('slim.mp3'))
  }
  const {videoCRC,files:previousIndex,...config}=manifest;
  const bytes=PVID.pack(fs.readFileSync(f('movie.mp4')),config,reduced),result=PVID.parse(bytes);
  for(const name of Object.keys(reduced)){
   if(name!=='loop.mp3'&&!Buffer.from(result.files[name]).equals(files[name]))throw Error('Asset changed: '+name)
  }
  fs.mkdirSync(path.dirname(path.resolve(dest)),{recursive:true});
  fs.writeFileSync(dest,bytes,{flag:'wx'});
  return {title:manifest.title,originalBytes:source.length,compactBytes:bytes.length,savedPercent:Number((100*(1-bytes.length/source.length)).toFixed(2)),frames,seconds:Number(duration),video:result.video.length,loop:result.files['loop.mp3']?.length||0}
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
module.exports=compact;
if(require.main===module){
 try{console.log(JSON.stringify(compact(...process.argv.slice(2)),null,2))}
 catch(error){console.error(error.message);process.exitCode=1}
}
