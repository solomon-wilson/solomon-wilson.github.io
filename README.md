# solomon-wilson.github.io

My portfolio. A headset waits on a night desk overlooking Freetown. Scroll, or choose a section, and a person picks it up, puts it on and takes you into a 3D world, where work experience is a bus route with a stop for each role. A simple text version serves slow connections, older phones and screen readers.

## Change the content

Edit `index.html` only. The 3D version reads its words from that page:

| In `index.html` | In the headset |
|---|---|
| `data-screen` blocks in About | About cards |
| entries in the `data-sheet` blocks in Experience | stops on the bus route, in page order (the first year in the date goes on the sign) |
| `article` in Projects | project cards (`data-art` picks the drawing: `route`, `candles`, `scatter` or `chat`) |
| `article` in Services | service cards |
| Contact list | the Contact card |

The portrait is `images/portrait.jpg`. The favicon files are `favicon.ico`, `images/favicon-192.png` and `images/apple-touch-icon.png`.

## Run it

There is no build step. From this folder run `python3 -m http.server 8000`, then open http://localhost:8000. Opening the file directly will not work, because browsers block JavaScript modules on `file://`.

GitHub Pages publishes whatever is on `main`.

## Which version a visitor sees

The 3D version opens by default. The simple version opens first when the browser reports a 2G or 3G connection, data saving or reduced motion, or has no WebGL 2, and whenever the 3D code fails to load. Buttons switch between the two and the choice is remembered. Add `?view=desk` or `?view=simple` to a link to force one.

## How scrolling works

Scrolling (or dragging up and down on a phone) moves one position forward or back, and everything on screen follows from it: the person putting the headset on, then the ride between stops, then the next section. The logic is in `playRide`, `travel` and `scrollBy` in `js/desk/main.js`. The view holds still at each card so that it can be read. With reduced motion, one scroll goes straight to the next card.

## If something breaks

- **Blank or broken 3D view:** open the browser console. The page falls back to the simple version by itself if the 3D view cannot start. If only the person fails to load, the camera flies straight into the headset.
- **Bad release:** run `git revert <commit>` and push. Pages redeploys in a minute or two.
- **Earlier designs:** the desk with a computer is commit `8ae25a6`, and the original site is `e034e4a`.

## Check it

`tools/check.mjs` opens both versions in Chrome and tests the pick-up, menu, keyboard, phone layout and fallbacks. The command is at the top of the file. Add a test's name to run only that one.

## Code

- `js/boot.js` chooses the version.
- `js/desk/main.js` holds the camera, clicks and controls.
- `js/desk/choreography.js` is the pick-up: every movement and its timing. `person.js` loads and poses the figure, `headset.js` draws the headset.
- `js/desk/inside.js` is the world inside: the cards on their boards, the bus route, the sun and its shadows. `art.js` has the project drawings.
- `js/desk/air.js` has the sky photograph, haze and sea. `land.js` has the coast road, beach, hillside, houses, palms and boats. `vehicles.js` has the minibus and traffic. `models.js` loads the packed models.
- `props.js` has the desk objects, `outside.js` the window, `textures.js` the painted surfaces and `sound.js` the sounds.
- `models/` has the figure, `models/world/` the vehicles, scenery, sky and ground, and `models/room/` the window view, wood and plaster.
- `tools/person/build.py` makes the figure from two [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars: `Business_Male_02` for the suit and `Male_Adult_12` for the head and hands. It needs Blender's Python module (`pip install bpy`), NumPy and Pillow. Put both avatars' `.fbx` files and their `m007_*` and `m008_*` textures in one folder and name it in `ROCKETBOX`; the command is at the top of the file. The finger angles that hold the headset are `HOLD` and `GRAB` in `choreography.js`. They were fitted to the headset's surface, so adjust them if its shape changes.
- The scripts in `tools/scene/` make the rest with Blender's Python module, NumPy and OpenCV: `minibus.py`, `car.py`, `kekeh.py` and `scenery.py` each take the output file as their only argument. You only need them to change a shape or a surface.
- `vendor/three.min.js` is Three.js r188, cut down to the parts used. To rebuild it, run this in a folder where `three@0.188` and `esbuild` are installed:
  `NODE_PATH=$PWD/node_modules npx esbuild <repo>/tools/three-entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=<repo>/vendor/three.min.js`

## Credits

The idea of an object you can step into was inspired by [Felix Rieseberg's site](https://felixrieseberg.com/). No code, models, textures or sounds were copied from it. The headset is an original design.

The figure is a generic character, not a likeness of me. It is adapted from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars, copyright (c) 2020 Microsoft, under the MIT licence in `models/rocketbox.LICENSE`. Three.js is MIT licensed. Barlow Condensed uses the SIL Open Font License.

The scroll-driven journey follows ideas from [cinematic-scroll](https://github.com/Motionsites-AI/cinematic-scroll) by MotionSites (MIT). The vehicles, houses, boats, hills and surfaces are original models made for this site, with no maker's badge or design. The tree pictures were rendered from [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT). The sky is "The Sky Is On Fire" from [Poly Haven](https://polyhaven.com/a/the_sky_is_on_fire) (CC0), with the hills added.
