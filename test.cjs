'use strict';
// Tests require only Node.js. The additional hybrid-media test uses FFmpeg.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const build = require('./build.cjs');
const shared = require('./shared.cjs');
const read = name => fs.readFileSync(path.join(__dirname, name));
const text = name => read(name).toString();
const parse = name => JSON.parse(text(name));

function checkScript(name) {
  const markup = text(name);
  for (const [, code] of markup.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    new vm.Script(code, { filename: name });
  }
}

for (const name of ['flux', 'orbit', 'lumen']) {
  const folder = 'site/' + name + '/';
  const file = folder + 'embed/game.pvid';
  const raw = read(file);
  const pkg = PVID.parse(raw);
  const { manifest: m, files, video } = pkg;
  assert.deepEqual(video, read(folder + 'video.mp4'));
  assert.equal(m.fps, 30);
  assert.equal(m.width / m.height, 9 / 16);
  const rebuilt = PVID.pack(video, m, files);
  assert(Buffer.from(rebuilt).equals(raw));
  assert.throws(() => PVID.parse(video), /video only/i);
  assert.throws(() => PVID.parse(raw.subarray(0, -1)));
  assert.throws(() => PVID.pack(video, m, { ...files, '../bad': Uint8Array.of(0) }));
  for (const i of [0, 200, raw.length - 1]) {
    const broken = Buffer.from(raw);
    broken[i] ^= 123;
    assert.throws(() => PVID.parse(broken));
  }

  const oembed = parse(folder + 'oembed.json');
  assert.equal(oembed.width / oembed.height, 9 / 16);
  assert.match(oembed.html, /^<iframe [^>]+><\/iframe>$/);
  assert.match(oembed.html, /aspect-ratio:9\/16/);
  for (const page of ['index.html', 'integrate.html', 'embed/index.html']) checkScript(folder + page);
  const player = text(folder + 'embed/index.html');
  assert(player.includes('data-preview="../video.mp4"'));
  assert(player.includes('data-src="./game.pvid"'));

  if (m.api === 'canvas-worker/1') {
    for (const key of ['data.json', 'game.js']) assert.deepEqual(files[key], read('games/' + name + '/files/' + key));
    assert.equal(build([]).includes(pkg.code), false);
  } else {
    assert.equal(m.api, 'godot-web/2');
    assert(!files['game.wasm.gz'] && !files['game.js.gz']);
    const rawEngine = shared.read(path.join(__dirname, file), m);
    const engine = PVID.readRuntime(rawEngine, m.godot);
    assert.throws(() => PVID.readRuntime(rawEngine, 'incompatible'));
    assert(WebAssembly.validate(zlib.gunzipSync(engine['game.wasm.gz'])));
    assert.equal(zlib.gunzipSync(files['game.pck.gz']).toString('ascii', 0, 4), 'GDPC');
    assert.deepEqual(files['lite.js'], read('games/lumen/playframe/lite.js'));
    assert(Buffer.from(PVID.lite(pkg)).equals(Buffer.concat([video, read(folder + 'embed/lite.bin')])));
    assert(player.includes('data-url="../../runtimes/' + m.runtime + '.pfr"'));
    const offline = build([file, file]);
    assert.equal((offline.match(/ data-engine="/g) || []).length, 1);
  }
  console.log(m.title, 'OK', raw.length, 'bytes', m.frames, 'frames');
}
checkScript('site/index.html');
console.log('Catalog and 9:16 previews verified.');
