const fs=require('node:fs'),path=require('node:path');
require('./format.js');
const shared=require('./shared.cjs');
function build(files,remote=false,opts={}){
 const engines=new Map();
 const read=f=>fs.readFileSync(path.join(__dirname,'host',f),'utf8');
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 let css=read('style.css'),license='';
 for(const name of fs.readdirSync(path.join(__dirname,'host/fonts'))){
  if(name.endsWith('.woff'))css=css.replace('fonts/'+name,'data:font/woff;base64,'+fs.readFileSync(path.join(__dirname,'host/fonts',name)).toString('base64'));
  if(name.endsWith('OFL.txt'))license+=read('fonts/'+name)
 }
 const scripts=['../format.js','icons.js','scene.js','fluxfx.cjs','runtime.js','engines.js','godot.js','player.js'].map(read).join(';\n');
 function register(id,version,raw){
  if(engines.has(id))return;
  if(remote&&opts.runtimeOut)shared.save(opts.runtimeOut,id,raw);
  const url=esc((opts.runtimeBase||'./runtimes/')+id+'.pfr');
  engines.set(id,'<script type="application/octet-stream" data-engine="'+id+'" data-version="'+esc(version)+'"'+(remote?' data-url="'+url+'"':'')+'>'+(remote?'':raw.toString('base64'))+'</script>')
 }
 for(const source of opts.engines||[]){
  const raw=fs.readFileSync(source),id=require('node:crypto').createHash('sha256').update(raw).digest('hex');
  if(raw.length<12||raw.readUInt32BE(4)>4096)throw Error('Invalid runtime.');
  const version=JSON.parse(raw.subarray(8,8+raw.readUInt32BE(4)).toString()).version;
  if(typeof version!=='string'||!version)throw Error('Missing version.');
  PVID.readRuntime(raw,version);
  register(id,version,raw)
 }
 const tags=files.map(f=>{
  const b=fs.readFileSync(f),{manifest}=PVID.parse(b);
  const {files:entries,videoCRC,...meta}=manifest;
  if(manifest.api==='godot-web/2'&&!engines.has(manifest.runtime)){
   register(manifest.runtime,manifest.godot,shared.read(f,manifest));
  }
  return '<script type="application/octet-stream" data-title="'+esc(manifest.title)+'"'+(remote?' data-meta="'+esc(JSON.stringify(meta))+'" data-src="./'+esc(path.basename(f))+'"':'')+'>'+(remote?'':b.toString('base64'))+'</script>'
 }).join('\n');
 return read('template.html').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>scripts).replace('<!--CARTRIDGES-->',()=>tags+'\n'+[...engines.values()].join('\n'))+'\n<!--\n'+license+'-->\n'
}
module.exports=build;
if(require.main===module){
 const [dest,...args]=process.argv.slice(2),files=[],engines=[];
 if(!dest)throw Error('node build.cjs output.html [game.pvid ...] [--remote] [--engine runtime.pfr]');
 let remote=false;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--engine')engines.push(args[++i]);
  else if(args[i]==='--remote')remote=true;
  else files.push(args[i])
 }
 fs.writeFileSync(dest,build(files,remote,{engines,runtimeOut:path.join(path.dirname(dest),'runtimes')}))
}
