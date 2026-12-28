// PlayFrame Embed. Static output only. Does not contact the target host or publish.
'use strict';
const fs=require('node:fs'), path=require('node:path'), {spawnSync}=require('node:child_process');
const build=require('./build.cjs');
const escapeHTML=v=>String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function baseURL(raw){
 if(raw==='--relative')return './';
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||!u.pathname.endsWith('/')||/[\[\]()<>"'\\]/.test(u.href))throw Error('Use a public HTTPS URL ending in / without credentials, parameters or fragments.');
 return u.href
}
const brand='<span class="brand"><svg viewBox="0 0 40 38" height="28" width="30" fill="none" aria-hidden="true"><path d="M5 4L29 19 5 34z" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M18 4L36 15Q41 19 36 23L18 34" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="4"/></svg>PlayFrame</span>';
const css=`
:root{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:dark;background:#0c0b17;color:#f5f4ff;--green:#c4fc58;--border:#36334d}
*{box-sizing:border-box}body{margin:0}a{color:inherit;text-underline-offset:4px}h1,h2,p{margin:0}p{line-height:1.55;color:#c1bbda}
header,.row,.brand,.buttons{display:flex;align-items:center;gap:16px}header,.row{justify-content:space-between}header{margin:auto;max-width:1260px;padding:0 24px;height:66px}
.brand{font-size:21px;letter-spacing:-1px;font-weight:750;gap:8px}.brand svg{color:var(--green)}
button,.btn{border:1px solid var(--border);background:#211e32;border-radius:10px;font:600 14px system-ui;color:white;padding:10px 15px;cursor:pointer;text-decoration:none;white-space:nowrap}
button:hover,.btn:hover{background:#403b53}.accent{color:#10131a;background:var(--green);border-color:var(--green)}.accent:hover{background:#dbff9b}
:focus-visible{outline:3px solid var(--green);outline-offset:3px}
#address{font-size:15px;color:white;background:#141222;padding:12px;border:1px solid var(--border);border-radius:10px;width:100%;min-width:0;margin-top:-9px}.card{min-width:0}.accent:disabled{opacity:.55}
main.docs{display:grid;grid-template-columns:minmax(270px,390px) minmax(0,1fr);align-items:start;gap:clamp(24px,5vw,70px);max-width:1140px;margin:32px auto;padding:0 24px 50px}
h1{font-size:clamp(30px,4vw,48px);line-height:1.08;letter-spacing:-1.8px;overflow-wrap:anywhere}h2{font-size:20px;letter-spacing:-.5px}
small{color:var(--green);font-size:13px;text-transform:uppercase;letter-spacing:1.8px;font-weight:750}
.buttons{gap:7px;flex-wrap:wrap}.buttons button[aria-pressed=true]{color:#10131a;background:var(--green);border-color:var(--green)}
.card{display:grid;gap:18px;align-content:start}.hint{font-size:15px}.code{width:100%;height:183px;resize:vertical;background:#141222;line-height:1.55;font:14px/1.6 ui-monospace,monospace;border:1px solid var(--border);color:#efebff;padding:15px;border-radius:12px;overflow-wrap:anywhere}
figure{margin:0 auto;width:100%;max-width:42vh;max-width:42dvh}.preview{display:block;width:100%;height:auto;border:0;aspect-ratio:9/16;background:#0c0b17 url(./poster.jpg) center/contain no-repeat}
figcaption{display:flex;align-items:center;justify-content:space-between;font-size:14px;color:#c6bddf;padding:15px 0}
hr{margin:0;border:none;border-top:1px solid var(--border)}#notice{font-size:14px;color:var(--green)}
@media(max-width:780px){main.docs{grid-template-columns:1fr;margin-top:12px}figure{max-width:min(400px,42vh);max-width:min(400px,42dvh);order:2}header{padding:0 14px}.brand{font-size:18px}.brand svg{width:24px}.btn,button{padding:9px 12px}}
@media(max-width:425px){main.docs{padding:0 15px 28px}header .btn{font-size:13px}}
`;
function embed(file,root,dest,handle,opts={}){
 if(!file||!root||!dest)throw Error('node embed.cjs Game.pvid https://example.com/game/ new_folder [--player-card | "@handle"]');
 const base=baseURL(root),relative=base==='./';
 const playerCard=Boolean(handle);
 if(handle==='--player-card')handle=undefined;
 if(playerCard&&relative)throw Error('The X Player Card requires a public HTTPS URL.');
 const sitePattern=/^@[A-Za-z0-9_]{1,15}$/;
 if(handle&&!sitePattern.test(handle))throw Error('Use --player-card or an X account in the form @handle.');
 if(opts.comparisonSite&&(!playerCard||handle||!sitePattern.test(opts.comparisonSite)))throw Error('A comparison requires --player-card and a valid X account in the form @handle.');
 const h=escapeHTML,b=h(base),src=path.resolve(file),output=path.resolve(dest);
 if(fs.statSync(src).size>PVID.MAX)throw Error('This package exceeds the player’s size limit.');
 const bytes=fs.readFileSync(src),pkg=PVID.parse(bytes),{manifest:m,video}=pkg,lite=PVID.lite(pkg);
 const title=h(m.title),desc=m.sync===false?'Watch the reel and start a new game.':'Watch the reel and take control whenever you like.';
 const label=m.title.replace(/[\[\]()*_`<>\r\n]/g,' ').trim()||'PlayFrame';
 const meta=`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0c0b17">`;
 function shareMeta(route,group){
  const square=route!=='',url=b+group+route;
  const site=group?opts.comparisonSite:handle;
  const thumbnail=b+(square?'square.jpg':'poster.jpg');
  const card=route==='link/'?'summary':playerCard?'player':'summary_large_image';
  return `<title>${title} · PlayFrame</title>
<meta name="description" content="${desc}">
<meta name="twitter:card" content="${card}">
${site?`<meta name="twitter:site" content="${site}">`:''}
<meta name="twitter:title" content="${title} · PlayFrame">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${thumbnail}">
<meta name="twitter:image:alt" content="Gameplay from ${title}">
${card==='player'?`<meta name="twitter:player" content="${b}embed/">
<meta name="twitter:player:width" content="${square?480:540}">
<meta name="twitter:player:height" content="${square?480:960}">`:''}
<meta property="og:title" content="${title} · PlayFrame">
<meta property="og:type" content="website">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${thumbnail}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="${square?720:540}">
<meta property="og:image:height" content="${square?720:960}">
<meta property="og:image:alt" content="Gameplay from ${title}">
${relative?'':'<link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'">'}
${square?'':`<link rel="alternate" type="application/json+oembed" href="${b}oembed.json" title="${title} · PlayFrame">`}`;
 }
 const attrs='width="540" height="960" allow="autoplay; fullscreen" allowfullscreen';
 const frame=`<iframe src="${b}embed/" title="${title} · PlayFrame" loading="lazy" ${attrs} style="display:block;width:100%;max-width:540px;height:auto;aspect-ratio:9/16;border:0;margin:auto"></iframe>`;
 const samples=[
 ['Link',base,'This link opens just the vertical reel in a browser. Share it on sites that block iframes.'],
 ['HTML',frame,'Paste the iframe into your website or blog. The reel fits the column and keeps its 9:16 aspect ratio.'],
 ['WordPress',frame,'Paste the iframe into a Custom HTML block. If your site removes it, use the Link option.'],
 ['BBCode',`[url=${base}]Play ${label}[/url]`,'Paste this into a forum that supports BBCode. The link opens the game.'],
 ['Markdown',`[Play ${label}](${base})`,'Use this in a Markdown post or forum. The link opens the playable reel.'],
 ['oEmbed',base+'oembed.json','The reel page links to this JSON descriptor for services that support oEmbed.'],
 ['Social',`Can you beat my score in ${label}?\n${base}`,playerCard?'The experimental X Player Card is configured. Share the reel page and include a direct link to play.':'Share the reel page. On video-only platforms, upload the MP4 and add a link to play wherever links are allowed.']
 ];
 const json={version:'1.0',type:'rich',title:m.title,provider_name:'PlayFrame',html:frame,width:540,height:960,thumbnail_url:base+'poster.jpg',thumbnail_width:540,thumbnail_height:960};
 const assets=path.join(output,'embed');
 fs.mkdirSync(output);fs.mkdirSync(assets);
 const out=(f,v)=>fs.writeFileSync(path.join(output,f),v,{flag:'wx'});
 out('embed/game.pvid',bytes);
 out('video.mp4',video);
 if(lite)out('embed/lite.bin',lite.subarray(video.length));
 if(pkg.files['Godot-LICENSE.txt']){
  out('Godot-LICENSE.txt',pkg.files['Godot-LICENSE.txt']);
  if(pkg.files['Godot-COPYRIGHT.txt.gz'])out('Godot-COPYRIGHT.txt.gz',pkg.files['Godot-COPYRIGHT.txt.gz'])
 }
 const shot=spawnSync(process.env.PLAYFRAME_FFMPEG||'ffmpeg',['-loglevel','error','-ss',String(Math.min(.65,(m.frames-1)/m.fps/2)),'-i',path.join(output,'video.mp4'),'-frames:v','1','-vf','split=2[bg][fg];[bg]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=26:2,eq=brightness=-0.15[base];[fg]scale=540:960:force_original_aspect_ratio=decrease[front];[base][front]overlay=(W-w)/2:(H-h)/2','-q:v','2',path.join(output,'poster.jpg')],{encoding:'utf8'});
 if(shot.error||shot.status!==0||!fs.existsSync(path.join(output,'poster.jpg')))throw Error('FFmpeg could not generate the poster. '+(shot.error?.message||shot.stderr));
 const noscript=`<noscript><style>body>*:not(noscript){display:none!important}body{margin:0;background:#0c0b17;display:grid;place-items:center;overflow:hidden}noscript{display:block;width:min(100vw,56.25vh);width:min(100vw,56.25dvh);aspect-ratio:9/16}</style><video controls playsinline poster="../poster.jpg" src="../video.mp4" style="position:static;display:block;width:100%;height:100%;object-fit:contain"></video></noscript>`;
 const app=build([src],true,{runtimeBase:opts.runtimeBase||'../runtimes/',runtimeOut:opts.runtimeOut||path.join(output,'runtimes')})
 .replace(/(<script\b[^>]*?\s)data-src="[^"]*"/i,(_,start)=>start+'data-src="./game.pvid" data-preview="../video.mp4"'+(lite?' data-lite="./lite.bin"':''))
 .replace(/<body class="reel">/,()=>'<body class="reel embed">'+noscript)
 .replace(/<title>[^<]*<\/title>/,()=>'<title>'+title+' · PlayFrame</title>');
 if(!app.includes('data-src="./game.pvid" data-preview="../video.mp4"')||!app.includes('<body class="reel embed">'))throw Error('The player template changed. Check the game source and embed mode.');
 out('embed/index.html',app);
 out('oembed.json',JSON.stringify(json,null,2));
 out('snippets.txt',samples.map(([tab,code,detail])=>tab+'\n'+detail+'\n\n'+code).join('\n\n────────────\n\n')+'\n');
 function sharePage(route,group=''){
  const folder=group+route;
  if(folder)fs.mkdirSync(path.join(output,folder),{recursive:true});
  const prefix=folder?'../'.repeat(folder.split('/').length-1):'./';
  out(folder+'index.html',`<!doctype html><html lang="en"><head>${meta}\n${shareMeta(route,group)}
<style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0c0b17}
body{display:grid;place-items:center}
iframe{display:block;width:min(100vw,56.25vh);width:min(100vw,56.25dvh);height:auto;aspect-ratio:9/16;border:0;background:url(${prefix}poster.jpg) center/contain no-repeat}
</style></head><body>
<iframe title="${title} · PlayFrame" src="${prefix}embed/" ${attrs}></iframe>
</body></html>`);
 }
 sharePage('');
 if(playerCard){
  // Keep one vertical game. Only the card viewport and thumbnail vary.
  const square=spawnSync(process.env.PLAYFRAME_FFMPEG||'ffmpeg',[
   '-loglevel','error','-i',path.join(output,'poster.jpg'),'-frames:v','1','-vf',
   'split=2[bg][fg];[bg]scale=720:720:force_original_aspect_ratio=increase,crop=720:720,boxblur=24:2,eq=brightness=-0.17[base];[fg]scale=-2:720[front];[base][front]overlay=(W-w)/2:0,setsar=1',
   '-q:v','2',path.join(output,'square.jpg')
  ],{encoding:'utf8'});
  if(square.error||square.status!==0)throw Error('FFmpeg could not generate the card thumbnail. '+(square.error?.message||square.stderr));
  sharePage('x/');
  sharePage('link/');
  if(opts.comparisonSite){
   for(const route of ['', 'x/', 'link/'])sharePage(route,'profile/');
  }
 }
 out('integrate.html',`<!doctype html><html lang="en"><head>${meta}<title>Embed ${title} · PlayFrame</title><style>${css}</style></head><body>
<header>${brand}<a class="btn" href="./">Back to game</a></header>
<main class="docs">
<figure><iframe class="preview" title="Preview of ${title}" src="./embed/" loading="lazy" ${attrs}></iframe>
<figcaption><span>${(m.frames/m.fps).toLocaleString('en-US',{maximumFractionDigits:1})} s · ${(bytes.length/1048576).toLocaleString('en-US',{maximumFractionDigits:2})} MiB</span><span>9:16</span></figcaption></figure>
<section class="card"><small>PlayFrame Embed</small><h1>Share ${title}</h1>
<p>Choose where to share your reel. Viewers can take control with a keyboard or touchscreen.</p>
${relative?'<p class="hint">These snippets use the current page URL. For social previews, rebuild with your final HTTPS address.</p>':''}
<label for="address">Game page URL</label>
<input id="address" type="url" autocomplete="off" spellcheck="false" aria-label="Game page URL">
<div class="buttons" role="group" aria-label="Format">
${samples.map((s,i)=>'<button type="button" aria-pressed="'+(i===0)+'">'+h(s[0])+'</button>').join('')}
</div><p id="hint">${h(samples[0][2])}</p>
<textarea id="code" class="code" readonly aria-label="Share snippet" spellcheck="false">${h(samples[0][1])}</textarea>
<div class="row"><span role="status" id="notice"></span><button id="copy" class="accent">Copy link</button></div>
<hr><p class="hint">Enter the URL where you host the game. Editing it updates these snippets only. To update social cards, rebuild and publish the site. Each platform decides whether to display the player.</p><div class="buttons"><a href="./snippets.txt" download>Download all examples</a><a class="btn" href="./video.mp4" download>Download MP4</a></div>
</section></main>
<script>
const samples=${JSON.stringify(samples).replaceAll('<','\\u003c')},relative=${relative};
const tabs=[...document.querySelectorAll('.buttons button')],code=document.querySelector('#code'),copy=document.querySelector('#copy'),msg=document.querySelector('#notice');
const originBox=document.querySelector('#address');
const root=samples[0][1];
let current=0;
originBox.value=relative?new URL('./',location.href).href:root;
originBox.oninput=()=>set(current);
function set(i){
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 current=i;const [,text,hint]=samples[i];document.querySelector('#hint').textContent=hint;
 let url;
 try{
  const value=originBox.value.trim();
  const u=new URL(value);
  if((!['http:','https:'].includes(u.protocol))||u.username||u.password||u.hash||u.search||/[<>"'()&]/.test(value)||u.href.includes('[')||u.href.includes(']'))throw Error();
  if(!u.pathname.endsWith('/'))u.pathname+='/';
  url=u.href;copy.disabled=false
 }catch{msg.textContent='Enter an HTTP or HTTPS URL without parameters.';code.value='';copy.disabled=true;return}
 code.value=text.replaceAll(root,()=>url);
 msg.textContent='';copy.textContent=i?'Copy code':'Copy link'
}
tabs.forEach((b,i)=>b.onclick=()=>set(i));set(0);
copy.onclick=async()=>{try{await navigator.clipboard.writeText(code.value);msg.textContent='Copied!'}catch{code.focus();code.select();msg.textContent='Text selected. Press Ctrl+C or ⌘C.'}};
</script></body></html>`);
 return output
}
module.exports=embed;
if(require.main===module){
 try{console.log('Created PlayFrame Embed in',embed(...process.argv.slice(2)))}
 catch(e){console.error(e.message);process.exitCode=1}
}
