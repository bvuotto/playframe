// Verify the static files or the deployed Pages site. This does not contact X.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

async function checkCards(base, directory, profile, fluxSite) {
  const root = new URL(base.replace(/\/?$/, '/'));
  assert.equal(root.protocol, 'https:');
  const request = url => fetch(url, {
    headers: { 'User-Agent': 'Twitterbot/1.0' }, redirect: 'manual', signal: AbortSignal.timeout(12000)
  });
  if (!directory) {
    const robots = await request(new URL('/robots.txt', root));
    console.log('robots.txt', robots.status);
    if (robots.ok) {
      for (const line of (await robots.text()).split('\n')) {
        if (/^\s*(user-agent|allow|disallow):/i.test(line)) console.log('robots.txt', line.trim());
      }
    } else await robots.body?.cancel();
  }
  const read = async (file, type = 'text/html') => {
    if (directory) return fs.readFileSync(path.join(directory, file.endsWith('/') ? file + 'index.html' : file));
    const url = new URL(file, root);
    // Simulate the crawler's user agent on the project's public files only.
    for (let attempt = 0; attempt < 5; ++attempt) {
      const res = await request(url);
      if (res.status === 404 && attempt < 4) {
        await res.body?.cancel();
        await delay(5000);
        continue;
      }
      const mime = res.headers.get('content-type')?.split(';')[0];
      console.log(res.status, mime, url.href);
      assert.equal(res.status, 200, url.href);
      assert.equal(mime, type, url.href);
      if (file.endsWith('/embed/')) {
        console.log('Frame headers', res.headers.get('x-frame-options') || 'none',
          res.headers.get('content-security-policy')?.match(/frame-ancestors[^;]*/i)?.[0] || 'no frame-ancestors directive');
      }
      return Buffer.from(await res.arrayBuffer());
    }
  };
  for (const name of ['flux', 'orbit', 'lumen']) {
    const game = name + '/';
    const href = new URL(game, root).href;
    const variants = [
      ['', 'player', 540, 960, 'poster.jpg'],
      ['x/', 'player', 480, 480, 'square.jpg'],
      ['link/', 'summary', 0, 0, 'square.jpg']
    ];
    const pages = variants.map(row => [...row, profile]);
    if (name === 'flux' && fluxSite) {
      for (const [route, ...fields] of variants) pages.push(['profile/' + route, ...fields, fluxSite]);
    }
    for (const [route, card, w, h, image, site] of pages) {
      const html = (await read(game + route)).toString();
      const tag = (key, value) => assert(html.includes('name="twitter:' + key + '" content="' + value + '"'), game + route + key);
      tag('card', card);
      tag('image', href + image);
      assert(html.includes('rel="canonical" href="' + href + route + '"'));
      assert(html.includes('property="og:url" content="' + href + route + '"'));
      assert.equal(new URL(html.match(/<iframe [^>]*src="([^"]+)"/)[1], href + route).href, href + 'embed/');
      if (card === 'player') {
        tag('player', href + 'embed/');
        tag('player:width', w);
        tag('player:height', h);
      } else assert(!html.includes('name="twitter:player'));
      if (site === '--player-card') assert(!/name="twitter:(site|creator)"/.test(html));
      else if (site) {
        tag('site', site);
        assert.equal((html.match(/name="twitter:site"/g) || []).length, 1);
      }
      if (route.startsWith('profile/')) console.log('Verified publisher attribution for', href + route);
    }
    for (const file of ['poster.jpg', 'square.jpg']) {
      const jpeg = await read(game + file, 'image/jpeg');
      assert(jpeg.length < 5000000 && jpeg.readUInt16BE() === 0xffd8);
    }
    assert((await read(game + 'embed/')).includes('data-src="./game.pvid"'));
    if (directory) {
      for (const file of ['video.mp4', 'embed/game.pvid']) assert(fs.statSync(path.join(directory, game, file)).size > 0);
    }
    console.log('Checked vertical, square and image cards for', href);
  }
}

module.exports = checkCards;
if (require.main === module) {
  checkCards(process.argv[2], null, '--player-card', process.env.FLUX_X_SITE?.trim()).catch(e => {console.error(e);process.exitCode=1});
}
