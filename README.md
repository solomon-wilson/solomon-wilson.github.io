# solomon-wilson.github.io

My portfolio: a 3D desk overlooking Freetown at night, with a simple text version for slow connections, older phones and screen readers.

## Change the content

Edit `index.html` only. The 3D desk reads its words from that page:

| In `index.html` | On the desk |
|---|---|
| `data-screen` blocks in About | pages on the computer |
| `data-sheet` blocks in Experience | sheets on the clipboard |
| `article` in Projects | floppy disks (`data-disk` is the label, `data-colour` the stripe, `data-art` the drawing: `route`, `candles`, `scatter` or `chat`) |
| `article` in Services | cards on the cork board (six fit) |
| Contact list | the phone (first four) |

The portrait is `images/portrait.jpg`. The favicon files are `favicon.ico`, `images/favicon-192.png` and `images/apple-touch-icon.png`.

## Run it

There is no build step. From this folder run `python3 -m http.server 8000`, then open http://localhost:8000. Opening the file directly will not work, because browsers block JavaScript modules on `file://`.

GitHub Pages publishes whatever is on `main`.

## Which version a visitor sees

The desk opens by default. The simple version opens first when the browser reports a 2G or 3G connection, data saving or reduced motion, or has no WebGL 2, and whenever the 3D code fails to load. Buttons switch between the two and the choice is remembered. Add `?view=desk` or `?view=simple` to a link to force one.

## If something breaks

- **Blank or broken desk:** open the browser console. The page falls back to the simple version by itself if the desk cannot start.
- **Bad release:** run `git revert <commit>` and push. Pages redeploys in a minute or two.
- **The old design:** it is the version at commit `e034e4a`.

## Check it

`tools/check.mjs` opens both versions in Chrome and tests the menu, disks, keyboard, phone layout and fallbacks. The command is at the top of the file.

## Code

- `js/boot.js` chooses the version.
- `js/desk/main.js` holds the camera, clicks and controls. `props.js` has the objects, `outside.js` the window, `screen.js` the computer, `textures.js` the painted surfaces and `sound.js` the rain.
- `vendor/three.min.js` is Three.js r188, cut down to the parts used. To rebuild it, run this in a folder where `three@0.188` and `esbuild` are installed:
  `NODE_PATH=$PWD/node_modules npx esbuild <repo>/tools/three-entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=<repo>/vendor/three.min.js`

## Credits

The idea of a desk you can explore was inspired by [Felix Rieseberg's site](https://felixrieseberg.com/). The code, models, textures and sounds here are original; nothing was copied from it. Three.js is MIT licensed. Barlow Condensed, IBM Plex Mono and Kalam use the SIL Open Font License.
