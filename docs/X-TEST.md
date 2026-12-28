# Can you play a hybrid MP4 inside an X post?

**In-feed gameplay remains unverified.** The X composer returned HTTP 403 in the test browser before the upload could begin. No file reached X, and no post went live. The tests below cover local files and the PlayFrame reader.

A hybrid MP4 stores the game in a `uuid` box after the video. Playing the game takes two steps. The file has to retain that box, and the player has to read it and start the game. Video playback alone proves neither step.

## Local results

The Lumen sample contains 12 seconds of H.264 video and AAC audio at 540 × 960. FFmpeg decoded all 360 frames from each of the five files. The [machine-readable report](hybrid-test.json) records the exact file sizes, payload sizes, codecs and tool versions.

| Input | PlayFrame detected the game | Media result |
| --- | --- | --- |
| Original `game.pvid` | Yes | Reference file |
| Copy named `PlayFrame.vid` | Yes | Byte-for-byte copy |
| Hybrid `PlayFrame_Hybrid.mp4` | Yes | Byte-for-byte copy |
| `Remux.mp4` | No | Both stream hashes matched the original |
| `Transcoded.mp4` | No | Re-encoded audio and video |

The remux is the important case. FFmpeg copied both media streams without changing their contents, yet omitted the PlayFrame box when it wrote the new container. These measurements describe the FFmpeg commands in this repository. They tell us nothing about which transformations X applies to an upload.

## Reproduce the test

From the root of [bvuotto/playframe](https://github.com/bvuotto/playframe), run either command with Node.js 20 or later, FFmpeg and ffprobe on your PATH.

```sh
npm run test:hybrid
node tools/test-hybrid.cjs site/lumen/embed/game.pvid local-trial
```

The npm command prints a report and removes its temporary files. The second command keeps the comparison files and `hybrid-test.json` in a new directory named `local-trial/`. Different encoder versions can produce different sizes.

For a manual check, open the hybrid MP4 in PlayFrame 5 with the matching runtime registered. Take control and tap to make the jellyfish swim upward. Then open the remuxed MP4 as a negative control. An ordinary video player can show both recordings.

## Verify an X integration

[X’s video guide](https://help.x.com/en/using-x/x-videos) covers video attachments. A native upload and a link to a hosted player test different experiences. Record the X client, date and result for each.

1. **Attachment.** In an authorized test post, try attaching the hybrid file. Check whether the composer accepts it. If an upload succeeds, record what controls the composer offers. Test the published post separately.
2. **Hosted player.** Share one game page per post, such as [Flux](https://bvuotto.github.io/playframe/flux/), [Lumen](https://bvuotto.github.io/playframe/lumen/) or [Orbit](https://bvuotto.github.io/playframe/orbit/). Leave out media attachments for this test. The Pages workflow uses the command below to create experimental Player Cards without account attribution. Running it locally only writes files to disk.
3. **Success criterion.** Count the game as playable inside X only if a tap or keystroke changes the game state within the published post. Opening a tab or an in-app browser is a link-out. Verify the result in each target client after obtaining authorization to publish.

```sh
npm run build:site -- https://bvuotto.github.io/playframe/ --player-card
```

Check that `dist/site/lumen/index.html` points to the HTTPS URL for `lumen/embed/` and declares a 540 × 960 player. The presence of those tags cannot establish whether X will show an interactive player. People can still open the game page directly if their client displays an image or a link.

## Troubleshoot a missing preview

Test one link at a time in separate drafts, without attachments. The Pages build creates three share pages for each demo, each with its own canonical URL. All three open the same 9:16 reel.

| Flux link | Requested preview |
| --- | --- |
| [Image](https://bvuotto.github.io/playframe/flux/link/) | Summary card with a square image. This is the fallback for sharing a browser game. |
| [Square player](https://bvuotto.github.io/playframe/flux/x/) | Experimental 480 × 480 player using that same image. |
| [Vertical player](https://bvuotto.github.io/playframe/flux/) | Original 540 × 960 player and vertical image. |

A working image card helps isolate Player Card issues. A blank draft alone cannot identify the cause or establish what X will display after publishing. The post-deploy check requests the static HTML, JPEGs and embeds using a simulated crawler user agent. It cannot verify actual access from X, its cache or in-feed playback.

The [archived Player Card documentation](https://web.archive.org/web/20260204163853/https://developer.x.com/en/docs/x-for-websites/cards/overview/player-card) listed an account attribution requirement and limited Player Cards to linear media. These experimental builds omit account attribution. Use the image link to share browser gameplay without relying on in-feed game support.

### Compare publisher attribution on Flux

The manual Pages workflow accepts an optional `flux_x_site` input. Enter your public X handle, including the @, to add a second set of Flux links. For a local build, set the `FLUX_X_SITE` environment variable when running the `--player-card` command above. No credentials or X posting permissions are involved.

| Original | With a public `twitter:site` tag |
| --- | --- |
| `flux/` | `flux/profile/` |
| `flux/x/` | `flux/profile/x/` |
| `flux/link/` | `flux/profile/link/` |

Each pair shares the same player, preview image and dimensions. The comparison page has its own URL and may be cached independently. Repeat the input on future deployments to keep these additional links online. Leaving the input empty publishes only the original pages.
