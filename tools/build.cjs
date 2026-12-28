'use strict';
const fs = require('node:fs');
const path = require('node:path');
const build = require('../build.cjs');
const catalog = require('../catalog.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const demos = ['lumen', 'flux', 'orbit'];
const from = (...parts) => path.join(root, ...parts);
const read = file => fs.readFileSync(file);
const copy = (a, b) => fs.cpSync(a, b, { recursive: true });

// Use the checked-in trailer, engine and sound. Changes to the game/replay source
// are picked up here. Re-record the trailer separately if the animation changes.
function preparePackages(folder) {
  fs.mkdirSync(folder);
  return demos.map(name => {
    const source = from('games', name);
    const pkg = PVID.parse(read(from('site', name, 'embed', 'game.pvid')));
    const video = read(from('site', name, 'video.mp4'));
    const files = { ...pkg.files };
    let manifest = pkg.manifest;
    if (name === 'lumen') {
      files['lite.js'] = read(path.join(source, 'playframe', 'lite.js'));
      manifest.help = read(path.join(source, 'playframe', 'help.txt')).toString().trim();
      const pfr = manifest.runtime + '.pfr';
      copy(from('site', 'runtimes', pfr), path.join(folder, 'runtimes', pfr));
    } else {
      manifest = JSON.parse(read(path.join(source, 'game.json')));
      for (const key of fs.readdirSync(path.join(source, 'files')).sort()) {
        files[key] = read(path.join(source, 'files', key));
      }
    }
    const output = path.join(folder, name + '.pvid');
    fs.writeFileSync(output, PVID.pack(video, manifest, files));
    return output;
  });
}

function assembleGodot(stage) {
  const demo = path.join(stage, 'Demo_Lumen');
  const addon = path.join(demo, 'addons', 'playframe');
  const sdk = path.join(addon, 'sdk');
  copy(from('games', 'lumen'), demo);
  copy(from('addons', 'playframe'), addon);
  fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, '.gdignore'), '');
  for (const part of [
    'build.cjs', 'capture.gd', 'catalog.cjs', 'cli.cjs', 'compact.cjs',
    'embed.cjs', 'EMBED.md', 'format.js', 'godot.cjs', 'host', 'notices',
    'shared.cjs', 'verify.cjs'
  ]) copy(from(part), path.join(sdk, part));
  for (const part of ['GUIDE.md', 'EMBED.md']) copy(from(part), path.join(stage, part));
  for (const part of ['Soundtrack.mp3', 'lumen-sizes.json']) copy(from('assets', part), path.join(stage, part));
}

function main() {
  const [mode, base = '--relative', profile] = process.argv.slice(2);
  if (!['all', 'site', 'offline', 'godot'].includes(mode)) {
    throw Error('node tools/build.cjs all|site|offline|godot [HTTPS_URL] [--player-card | @handle]');
  }
  fs.mkdirSync(dist, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(dist, '.build-'));
  const output = path.join(tmp, 'result');
  fs.mkdirSync(output);
  try {
    if (mode === 'all' || mode === 'godot') assembleGodot(output);
    if (mode !== 'godot') {
      const packages = preparePackages(path.join(tmp, 'packages'));
      if (mode === 'all' || mode === 'site') {
        const target = path.join(output, 'site');
        catalog(base, target, packages, profile);
        if (profile) {
          const assert = require('node:assert/strict');
          for (const name of demos) {
            const folder = path.join(target, name);
            const href = new URL(name + '/', base.replace(/\/?$/, '/')).href;
            const html = read(path.join(folder, 'index.html')).toString();
            for (const [key, value] of Object.entries({
              card: 'player', player: href + 'embed/', image: href + 'poster.jpg',
              'player:width': '540', 'player:height': '960'
            })) {
              assert(html.includes(`name="twitter:${key}" content="${value}"`), name + ' missing card field ' + key);
            }
            if (profile === '--player-card') assert(!/name="twitter:(site|creator)"/.test(html));
            else assert(html.includes(`name="twitter:site" content="${profile}"`));
            for (const file of ['poster.jpg', 'embed/index.html', 'video.mp4', 'embed/game.pvid']) {
              assert(fs.statSync(path.join(folder, file)).size > 0);
            }
            console.log('Verified Player Card', href);
          }
        }
        fs.writeFileSync(path.join(target, '.nojekyll'), '');
      }
      if (mode === 'all' || mode === 'offline') {
        fs.writeFileSync(path.join(output, 'PlayFrame_5.html'), build(packages));
      }
    }
    // Only generated outputs are refreshed. Never remove the tracked site/ or games/.
    for (const name of fs.readdirSync(output)) {
      const target = path.join(dist, name);
      fs.rmSync(target, { recursive: true, force: true });
      fs.renameSync(path.join(output, name), target);
      console.log(path.relative(root, target));
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
