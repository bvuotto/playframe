# PlayFrame 5 · Godot and playable reels

PlayFrame packages a video, audio and game data into a PVID 3 file. For Godot games, the default `godot-web/2` profile refers to an engine registered with the player. PlayFrame 5 also opens `godot-web/1` packages with a bundled engine and `canvas-worker/1` games.

## Try Lumen

If you cloned [bvuotto/playframe](https://github.com/bvuotto/playframe), run `npm run build:godot` from the repository root and open `dist/`. This guide uses paths relative to that directory. The editable sources are in `games/lumen/` and `addons/playframe/` in the repository. Keep your changes in the source tree or a separate project because the build refreshes the generated copy.

1. Install Godot and the matching Web export templates, Node.js 20 or later, FFmpeg and ffprobe. Make sure the editor can find `node`, `ffmpeg` and `ffprobe` on your PATH. The Godot export process requires no npm packages.
2. Import `Demo_Lumen/project.godot`. This project includes the plugin, its autoload, a single-threaded Web preset and a GDScript scene. Press **F5** to play locally.
3. Open **PlayFrame** from the editor toolbar or tools menu. Leave the video field blank to record the scene. Select `Soundtrack.mp3`, set the duration to 12 seconds, and enable compression, the shared runtime and frame synchronization. Choose an output directory outside the project and click **Export**. You can leave the URL blank for local testing.
4. Open the generated `player.html` in a recent browser. Choose **Take control** and tap or press **Space** to swim. Press **P** to pause, **M** to toggle sound and **V** to return to the recording. Some browsers wait for the first user interaction before starting audio.
5. To host the game, upload the contents of the generated `site/` directory to a static web server. Open `integrate.html` at the hosted address to copy the iframe. See [EMBED.md](EMBED.md) for social cards and oEmbed.

## Use the plugin in another project

Copy the entire `Demo_Lumen/addons/playframe` directory to `addons/playframe` in your project, including the hidden `sdk/.gdignore` file. Enable PlayFrame under **Project → Project Settings → Plugins**, then save the project. The plugin registers an autoload named `PlayFrameBridge`. Resolve any conflict with an existing autoload of that name before exporting. Keep your own project file and export presets.

Create a **Web** preset under **Project → Export**. Use the Compatibility renderer and GDScript. Disable thread support, GDExtension support and the progressive web app option. The integration targets the official Godot 4.8 Web templates. Check the generated Web files for compatibility if you use another Godot 4 version. The player does not include .NET or native extension support.

| Playback mode | What the player does | What to provide |
| --- | --- | --- |
| Start from the beginning | Opens the initial game scene when the viewer starts playing. | Disable synchronization. Provide a trailer or let PlayFrame record the opening scene at 30 fps with no input. A static menu will produce a static video. |
| Take control | Starts the game at the video frame the viewer selected. | Enable synchronization and implement the scene methods below. Use the same replay to record the scene and reconstruct its state. |

For a compact tennis demo, for example, record one point with two characters and a single court. Create an export preset that includes only the demo scenes and their dependencies. Check resources loaded by path and any autoloads. Exclude editing files, unused levels, original video sources, duplicate audio and online services such as matchmaking or purchases. Keep credentials out of the package.

## Synchronize a scene with the video

PlayFrame uses integer frame numbers from 0 through N − 1 at 30 Hz. Implement the following methods on the root node of the main scene. You can find a complete example in `Demo_Lumen/lumen.gd`.

| Method | Responsibility |
| --- | --- |
| `playframe_seek(frame: int)` | Reconstruct and draw the requested frame. Suspend automatic simulation while seeking. The recorder calls this method once per captured image. |
| `playframe_start(frame: int)` | Restore the state, enable input and start simulation. The bridge calls this method when the scene is ready. In unsynchronized mode, it passes frame zero if the method exists. |
| `playframe_pause(paused: bool)` | Optional. Without this method, the bridge pauses the scene tree. |

Video frames do not encode physics, collisions or AI state. Use deterministic initial conditions and a sequence of inputs indexed by frame. Longer games can store periodic snapshots to shorten the replay needed to reach a frame. If you edit a trailer, keep the mapping between video time and simulation time intact.

Recording requires a physical or virtual display and temporary disk space for the frames. The recorder uses the selected MP3 as the soundtrack. It does not capture Godot's native audio mixer. If you supply an MP4 with an audio track, the exporter re-encodes that track as AAC and uses the selected MP3 for gameplay.

## Export from the command line

Run the following commands in the directory containing `Demo_Lumen` and `Soundtrack.mp3`. Node accepts forward slashes on Windows. The first command expects `godot` on your PATH. You can also pass `--godot "path/to/godot"`. The editor plugin supplies the executable path automatically.

```sh
node Demo_Lumen/addons/playframe/sdk/godot.cjs export --project Demo_Lumen --out output --seconds 12 --music Soundtrack.mp3 --sync yes --compact yes --runtime shared
node Demo_Lumen/addons/playframe/sdk/cli.cjs inspect output/Lumen/Lumen.pvid
node Demo_Lumen/addons/playframe/sdk/embed.cjs output/Lumen/Lumen.pvid https://example.com/lumen/ published-site
```

For a project without synchronization methods, pass `--sync no`. Add `--video trailer.mp4` to use a recording you already have. The flags `--preset`, `--title`, `--help`, `--ffmpeg`, `--ffprobe`, `--base` and `--profile` each take one value. The output directory must be outside your project. The exporter derives the folder name from the title and adds a timestamp if the folder already exists.

| Output | Contents |
| --- | --- |
| `Lumen.pvid` | MP4, Godot PCK, game resources, optional music and runtime ID. With `--runtime bundled`, it also includes the engine. |
| `runtimes/` | Shared Godot engine and license notices. One copy is available here for rebuilding players and one in the generated site for hosting. |
| `Lumen_Lite.pvid` | Optional Canvas 2D edition if the project includes its source. |
| `video.mp4` | Standard video for sharing on video platforms. |
| `player.html` | Self-contained player you can open directly from disk. Base64 encoding increases the HTML file size. |
| `site/` | Player, game page, poster and embed builder. |
| `sizes.json` | Package and component sizes in bytes. |

## Share one runtime across games

The main saving comes after the first Godot game. The player fetches the video first and loads the matching runtime only when someone starts a Godot session. A first-time visitor downloads the game and the engine. Later games that use the same engine can share the cached copy. The Canvas edition can skip that download altogether.

Offline HTML contains one copy of each required engine. For web hosting, upload the generated `runtimes/` folder along with the rest of the site. The catalog and its reels use the same folder. Serve these binary files unchanged.

The engine ID is the SHA-256 digest of the PFR file, which includes its version. The player registers the sources at build time. A game package can reference an ID but cannot supply its own download URL. The player verifies the digest, stores the bytes in Cache Storage and coordinates concurrent requests when the browser supports it.

Caching depends on the browser, origin and embedding context. Changing domains, using private browsing, clearing storage or updating the engine can trigger another download. If persistent storage is unavailable, the in-memory copy lasts until the page closes. Use HTTPS or localhost.

## Embed the reel

The game page and the `embed/` route show only a vertical reel with controls over the content. Open `integrate.html` to copy the responsive iframe. A catalog containing Lumen puts the builder at `lumen/integrate.html`. The setup page stays outside the reel. Replace the sample address below with your own.

```html
<iframe src="https://example.com/lumen/embed/" title="Lumen" loading="lazy"
  width="540" height="960" allow="autoplay; fullscreen" allowfullscreen
  style="display:block;width:100%;max-width:540px;height:auto;aspect-ratio:9/16;border:0;margin:auto"></iframe>
```

## Reduce package size

Compact mode uses a release export, level 9 gzip for WASM, PCK and JavaScript, H.264 video at 30 fps with a maximum long edge of 960 pixels, and audio at 80 kbit/s. Compare the result with `--compact no` if your UI contains small text. The package limit is 64 MiB and the preview limit is 180 seconds. Trim the export preset before compressing a large game. Budget separately for the memory needed after decompression.

The embed and catalog load the MP4 first. If the server supports HTTP Range, the player requests just the remaining bytes of the PVID when someone starts playing. It also accepts the whole file if the server ignores Range. The download button preserves the package profile. A shared package still requires a player with the matching engine.

### Optional Canvas edition

Lumen includes an equivalent game written separately in Canvas 2D. For your own version, provide `playframe/lite.js` implementing `Game.init(data, assets)`, `Game.seek(frame)`, `Game.step(command)`, `Game.draw(context)` and `Game.status()`. The example is self-contained and responds to taps or the Space key. The SDK does not translate GDScript into JavaScript.

When this edition is available, the player chooses it if WebGL 2 is unavailable, the browser requests data savings or the player URL includes `?lite=1`. The hosted `embed/lite.bin` contains only the additional data for this edition. The player reuses the MP4 it has already downloaded.

Put short instructions in `playframe/help.txt`. To enable synchronization by default the first time the export panel opens, add an empty `playframe/sync.flag`. Keep a `.gdignore` file in that folder to exclude these supporting files from the PCK.

## Convert an older Godot package

From `Demo_Lumen/addons/playframe/sdk/`, adjust the paths below and use new output filenames.

```sh
node shared.cjs Lumen_old.pvid Lumen_new.pvid
node verify.cjs Lumen_new.pvid
node build.cjs Offline.html Lumen_new.pvid
```

The converter extracts the engine from a `godot-web/1` package and preserves the exact video, music and PCK bytes. Keep `runtimes/` alongside the new PVID when building another site, or set `PLAYFRAME_RUNTIMES` to a local directory of engines.

To prepare an empty offline player for future games, run `node build.cjs Player.html --engine runtimes/ID.pfr`. Replace `ID` with the generated filename stem. Repeat `--engine` for multiple versions. The build automatically registers the engines of any games you include.

To keep the engine inside every package, disable shared runtime in the editor or pass `--runtime bundled`. This lets you distribute the PVID independently of a runtime registry. It still needs a compatible player. Renaming the file to MP4 cannot make a standard video player run the game.

## Other SDK commands

Run these from `Demo_Lumen/addons/playframe/sdk/`. Adjust paths and output names for your project. Give each game in a catalog a distinct title.

```sh
node compact.cjs original.pvid smaller.pvid
node catalog.cjs https://example.com/demos/ catalog Lumen.pvid Flux.pvid Orbit.mp4
node build.cjs Player.html
node build.cjs Offline.html Lumen.pvid Flux.pvid Orbit.mp4
node cli.cjs unpack Lumen.pvid contents
node cli.cjs hybrid Lumen.pvid Lumen_Hybrid.mp4
```

For Canvas games, `compact.cjs` preserves the game code and replay, re-encodes the media and removes the extra WebM copy. Use the exporter's compression setting for Godot projects.

## Compatibility and test coverage

PVID 3 stores its game payload in a final MP4 `uuid` box. The manifest selects the runtime API. Godot requires WebGL 2 and WebAssembly. Compressed resources also require `DecompressionStream`. The Canvas edition uses a Worker and OffscreenCanvas. Both need H.264 and AAC playback.

The player launches Godot in an isolated iframe with assets in memory and a local resource handler for fetch requests. Design the demo to run without a server, login or persistent storage. Only open games from sources you trust. CRC checks detect corruption but cannot establish who created the package. Install the matching Godot export templates separately. Engine notices are in `Demo_Lumen/addons/playframe/sdk/notices/`. Check the licenses for your own assets before distribution.

The original development tests covered Godot 4.8 and Node 24 on Linux, export from the editor, scene capture, packaging and Canvas gameplay in Chrome. Two demos with different PCK files requested a shared engine once. Reloading the page made zero additional engine requests. The test browser lacked WebGL 2, so check Godot rendering on a compatible device before a public release.
