// Optional gallery with one URL and a dedicated embed for each original package.
'use strict';
const fs=require('node:fs'),path=require('node:path'),build=require('./build.cjs'),embed=require('./embed.cjs');
function catalog(base,dir,files,profile,comparisons=new Map()){
 if(!base||!dir||!files.length)throw Error('node catalog.cjs --relative new-folder game.pvid [game2.pvid ...]');
 if(base!=='--relative'&&!base.endsWith('/'))base+='/';
 const slugs=new Set(),dest=path.resolve(dir);
 fs.mkdirSync(dest);
 const refs=[];
 for(const file of files){
  const cart=PVID.parse(fs.readFileSync(file));
  const slug=cart.manifest.title.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'')||'demo';
  if(slugs.has(slug))throw Error('Two games have the same URL slug. Give each game a unique title.');
  slugs.add(slug);
  const folder=path.join(dest,slug);
  embed(file,base==='--relative'?base:base+slug+'/',folder,profile,{runtimeBase:'../../runtimes/',runtimeOut:path.join(dest,'runtimes'),comparisonSite:comparisons.get(slug)});
  refs.push(' data-src="./'+slug+'/embed/game.pvid" data-preview="./'+slug+'/video.mp4" data-integrate="./'+slug+'/integrate.html"'+(cart.files['lite.js']?' data-lite="./'+slug+'/embed/lite.bin"':''))
 }
 let i=0;
 const html=build(files,true,{runtimeOut:path.join(dest,'runtimes')}).replace(/ data-src="[^"]*"/g,()=>refs[i++]);
 if(i!==files.length)throw Error('Could not build the catalog.');
 fs.writeFileSync(path.join(dest,'index.html'),html)
}
if(require.main===module)try{catalog(process.argv[2],process.argv[3],process.argv.slice(4))}catch(e){console.error(e.message);process.exitCode=1}
module.exports=catalog;
