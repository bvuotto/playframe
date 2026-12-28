# PlayFrame

**Watch a reel. Tap to take control. Keep playing from the frame you chose.**

In **Lumen**, a jellyfish is about to drift into a coral reef. Tap the video and the next move is yours. The game picks up at the same spot, with the same pearls collected. Press **V** to go back to the recording and try a different move.

PlayFrame is an experimental web player and toolkit for making short, playable videos. It includes the **PVID 3** file format, a **Godot exporter**, a **shared runtime** and an **embed builder** for vertical reels.

**[Open the web player](https://bvuotto.github.io/playframe/)** · [Play Lumen](https://bvuotto.github.io/playframe/lumen/) · [Play Flux](https://bvuotto.github.io/playframe/flux/) · [Play Orbit](https://bvuotto.github.io/playframe/orbit/)

<p align="center">
  <img src="site/lumen/poster.jpg" alt="Lumen, a jellyfish swimming through coral" width="27%">
  <img src="site/flux/poster.jpg" alt="Flux, a falling-block puzzle" width="27%">
  <img src="site/orbit/poster.jpg" alt="Orbit, a spaceship dodging asteroids" width="27%">
</p>

## Play a demo locally

The [site](site/) directory is ready to serve. From the repository root, start a local server with Python 3.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

On Windows you can use `py` instead of `python`. Open the [catalog](http://127.0.0.1:8080/) or choose a reel below. These links use your local server.

| Reel | How to play | Runtime | Embed builder |
| --- | --- | --- | --- |
| [Lumen](http://127.0.0.1:8080/lumen/) · 12 s | Tap or press Space to swim up and collect pearls. | Godot 4.8 with a Canvas fallback | [Embed Lumen](http://127.0.0.1:8080/lumen/integrate.html) |
| [Flux](http://127.0.0.1:8080/flux/) · 20 s | Rotate falling blocks and clear lines to reach 3,000 points. | Canvas | [Embed Flux](http://127.0.0.1:8080/flux/integrate.html) |
| [Orbit](http://127.0.0.1:8080/orbit/) · 14 s | Change lanes with the arrow keys. Press Space to shield the ship. | Canvas | [Embed Orbit](http://127.0.0.1:8080/orbit/integrate.html) |

Select **Unmute** for audio. Let the video run for a few seconds, then tap it or select **Take control**. Press **P** to pause or resume, **M** to toggle sound, or **V** to end the live game and return to the video.

## What is inside a .pvid file?

A PVID 3 file starts with an MP4. The final ISO BMFF `uuid` box contains a manifest, game code or a game pack, and assets. An ordinary video player can play the recording if it skips the extra box. PlayFrame reads the box and starts the matching game runtime.

The recording supplies the picture and sound. The game supplies the state. For a synchronized takeover, the game reconstructs the selected frame from replay data or its own simulation. A game without this integration can start a new session after the trailer.

| Profile | What travels with the video |
| --- | --- |
| `godot-web/2` | The Godot PCK, optional audio and fallback, and the identifier of a shared runtime. |
| `godot-web/1` | The PCK and the Godot Web runtime bundled together. |
| `canvas-worker/1` | JavaScript game logic, data and assets used by a worker with OffscreenCanvas. |

The [Lumen build report](assets/lumen-sizes.json) shows the benefit of sharing the engine. The playable file is **1.23 MB**. A separate **9.72 MB** runtime serves compatible games. The first Godot session still needs the engine. Later sessions can reuse the cached copy when the runtime ID and browser storage context match. Lumen includes a separately written Canvas fallback for devices without WebGL 2.

## Make a playable reel with Godot

1. Install Node.js 20 or later, FFmpeg, ffprobe, Godot and matching Web export templates.
2. Run `npm run build:godot` and import `dist/Demo_Lumen/project.godot`.
3. Open **PlayFrame** in the Godot editor. Select `dist/Soundtrack.mp3`, choose a new output folder outside the project and leave the video field empty to record the scene.
4. Export the demo and open the generated `player.html`. Try taking control at two different points in the video.

The [Godot guide](GUIDE.md) covers the scene hooks, automated recording, compression, runtime selection and command-line export. Keep edits in [games/lumen](games/lumen/) and [addons/playframe](addons/playframe/) or in your own project. A build refreshes the copy under `dist/`. Changes to GDScript require a new Web export.

## Embed just the reel

Share the game page at `/lumen/` or use its `/lumen/embed/` route in an iframe. Both show a vertical 9:16 reel. The catalog and the snippet builder stay outside the frame. Replace the example deployment URL with your host.

```html
<iframe
  src="https://bvuotto.github.io/playframe/lumen/embed/"
  title="Lumen · PlayFrame" loading="lazy" width="540" height="960"
  allow="autoplay; fullscreen" allowfullscreen
  style="display:block;width:100%;max-width:540px;height:auto;aspect-ratio:9/16;border:0;margin:auto">
</iframe>
```

The [embed guide](EMBED.md) includes WordPress, BBCode, Markdown, oEmbed and link previews. Where a platform blocks iframes, share the game page directly.

### GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) runs manually from the default branch. A push alone does not publish the site. **A Pages site can expose the game files publicly even when the repository is private.** Check [plan availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [publication settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) before deploying.

1. In **Settings → Pages**, choose **GitHub Actions** as the source.
2. In **Actions → Deploy playable reels to GitHub Pages**, select the default branch and confirm publication when ready.
3. Use the URL returned by the deployment. The workflow builds absolute links for the configured domain and uploads only `dist/site/`.

### Hybrid MP4 and X

A hybrid MP4 is a byte-for-byte copy of a playable PVID. Renaming an ordinary MP4 cannot add a game. In our [local media test](docs/X-TEST.md), FFmpeg preserved the video and audio streams during a remux but dropped the game block. See the [test report](docs/hybrid-test.json) for the file-by-file results.

To test a Player Card, paste one of the three game links above into an X post. The game page supplies the poster and links to the 9:16 player. The Pages workflow requests Player Cards without attributing them to an X account. X decides how the card opens. Gameplay inside an X post remains unverified.

## Build and test

Use Node.js 20 or later. Site generation needs FFmpeg, and the media test also uses ffprobe. The commands below run without installing npm packages.

```sh
npm test
npm run test:hybrid
npm run build
```

| Command | Result |
| --- | --- |
| `npm run build:site -- https://bvuotto.github.io/playframe/ --player-card` | Creates the Pages catalog under `dist/site/` and checks all three X Player Cards. |
| `npm run build:offline` | Creates `dist/PlayFrame_5.html` with all three games and one copy of each engine. |
| `npm run build:godot` | Assembles the editor plugin and SDK in `dist/Demo_Lumen/`. |
| `node cli.cjs inspect site/lumen/embed/game.pvid` | Prints the manifest. |
| `node cli.cjs hybrid site/lumen/embed/game.pvid Lumen.mp4` | Writes a hybrid MP4 without re-encoding. |
| `node verify.cjs site/lumen/embed/game.pvid` | Checks the package, the WebAssembly module and the runtime. |

The [player](host/) uses [format.js](format.js) to read packages and [shared.cjs](shared.cjs) helps build shared runtimes. The [build tools](tools/) reuse the checked-in recordings and Godot PCK. Install the optional development dependency with `npm install` to render a new Flux replay with [render.cjs](render.cjs). Godot attribution and third-party notices are in [notices](notices/).

Only run packages from creators you trust. The integrity checks detect damaged files and mismatched runtimes. They do not authenticate game authors. Keep credentials out of anything delivered to the browser.
