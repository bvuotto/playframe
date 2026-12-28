const fs=require('node:fs'),path=require('node:path');require('./format.js');
const [op,src,dest]=process.argv.slice(2),read=p=>fs.readFileSync(p);
function write(file,b){fs.writeFileSync(file,b,{flag:'wx'})}
if(op==='pack'&&dest){
 const get=n=>read(path.join(src,n)),files=Object.create(null);
 for(const f of fs.readdirSync(path.join(src,'files')).sort())files[f]=get('files/'+f);
 const b=PVID.pack(get('video.mp4'),JSON.parse(get('game.json')),files);
 write(dest,b);console.log(dest,b.length)
}else if(['inspect','unpack','hybrid','video'].includes(op)){
 const b=read(src),{manifest,files,video}=PVID.parse(b);
 if(op==='inspect')console.log(JSON.stringify(manifest,null,2));
 if(op==='hybrid')write(dest,b);
 if(op==='video')write(dest,video);
 if(op==='unpack'){
  fs.mkdirSync(dest);fs.mkdirSync(path.join(dest,'files'));
  const {files:index,videoCRC,...m}=manifest;
  write(path.join(dest,'game.json'),JSON.stringify(m,null,2));
  write(path.join(dest,'video.mp4'),video);
  for(const f of Object.keys(files))write(path.join(dest,'files',f),files[f]);
 }
}else throw Error('node cli.cjs pack folder Game.pvid | inspect Game.pvid | unpack Game.pvid new_folder | hybrid Game.pvid Hybrid.mp4 | video Game.pvid Video.mp4')
