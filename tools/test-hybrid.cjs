// Offline media test. No uploads or game code execution.
// node tools/test-hybrid.cjs [source.pvid] [new-output-folder]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
require(path.join(root, 'format.js'));

const source = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'site/lumen/embed/game.pvid');
const retain = Boolean(process.argv[3]);
const out = retain ? path.resolve(process.argv[3]) : fs.mkdtempSync(path.join(os.tmpdir(), 'playframe-test-'));
if (retain) fs.mkdirSync(out);
const file = name => path.join(out, name);
const run = (program, args) => execFileSync(program, args, {encoding: 'utf8', windowsHide: true, timeout: 120000});
const ffmpeg = args => run('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', ...args]);
const streamHash = f => ffmpeg(['-i', f, '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', '-f', 'streamhash', '-hash', 'sha256', '-']);
function inspect(f, original, expectedGame) {
  const bytes = fs.readFileSync(f);
  const {streams, format} = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_type,codec_name,nb_read_frames,width,height,avg_frame_rate:format=duration', '-of', 'json', f]));
  const video = streams.find(s => s.codec_type === 'video');
  const audio = streams.find(s => s.codec_type === 'audio');
  assert.equal(video?.codec_name, 'h264');
  assert.equal(audio?.codec_name, 'aac');
  assert.equal(+video.nb_read_frames, original.manifest.frames);
  assert.equal(video.width, original.manifest.width);
  assert.equal(video.height, original.manifest.height);
  let gameBytes = 0;
  if (expectedGame) {
    assert(bytes.equals(original.bytes), 'Changing the extension altered the file contents.');
    const parsed = PVID.parse(bytes);
    assert.deepEqual(parsed.manifest, original.manifest);
    gameBytes = bytes.length - parsed.video.length;
    assert.equal(bytes.toString('ascii', parsed.video.length + 4, parsed.video.length + 8), 'uuid');
  } else {
    // Require the specific missing-game error to rule out a CRC failure.
    assert.throws(() => PVID.parse(bytes), /video only/i);
  }
  return {file: path.basename(f), bytes: bytes.length, playFrameBytes: gameBytes, video: video.codec_name,
    audio: audio.codec_name, resolution: video.width+'x'+video.height, fps: video.avg_frame_rate,
    frames: +video.nb_read_frames, seconds: +format.duration, gameDetected: expectedGame};
}
try {
  const original = PVID.parse(fs.readFileSync(source));
  const hybrid = file('PlayFrame_Hybrid.mp4'), alias = file('PlayFrame.vid');
  const copied = file('Remux.mp4'), recoded = file('Transcoded.mp4');
  run(process.execPath, [path.join(root, 'cli.cjs'), 'hybrid', source, hybrid]);
  fs.copyFileSync(hybrid, alias, fs.constants.COPYFILE_EXCL);
  const input = ['-i', hybrid, '-map', '0:v:0', '-map', '0:a:0'];
  ffmpeg([...input, '-c', 'copy', '-movflags', '+faststart', copied]);
  ffmpeg([...input, '-c:v', 'libx264', '-threads', '1', '-crf', '24', '-preset', 'fast',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', recoded]);
  const before = streamHash(hybrid);
  assert.equal(streamHash(copied), before, 'The remux changed the audio or video streams.');
  assert.notEqual(streamHash(recoded), before, 'The transcode left both streams unchanged.');
  const report = {
    scope: 'Local test of the PlayFrame reader and FFmpeg. This test does not measure media processing or gameplay on X.',
    node: process.version, ffmpeg: run('ffmpeg', ['-version']).split(/\r?\n/)[0],
    game: original.manifest.title, api: original.manifest.api, gameFiles: Object.keys(original.files),
    streamsUnchangedAfterRemux: true, streamsChangedAfterTranscode: true,
    results: [source, hybrid, alias, copied, recoded].map((f, i) => inspect(f, original, i < 3))
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (retain) fs.writeFileSync(file('hybrid-test.json'), json, {flag: 'wx'});
  process.stdout.write(json);
} finally {
  if (!retain) fs.rmSync(out, {recursive: true, force: true});
}
