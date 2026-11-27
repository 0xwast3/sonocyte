<p align="center">
  <img src="docs/media/mark.svg" width="84" alt="">
</p>

<h1 align="center">sonocyte</h1>

<p align="center"><b>Can sound hold a living cell?</b></p>

<p align="center">
A drop of medium with one cell inside, floating in mid air between two domes of 40 kHz emitters.<br>
Built in code and running live in three.js, on a 25 second loop.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/three.js-r170-FAB903?style=flat-square&labelColor=4A4B4C" alt="three.js r170">
  <img src="https://img.shields.io/badge/WebGL_2-GLSL_3.0-10C521?style=flat-square&labelColor=4A4B4C" alt="WebGL 2, GLSL 3.0">
  <img src="https://img.shields.io/badge/PBR-iridescence-00C1FE?style=flat-square&labelColor=4A4B4C" alt="PBR, iridescence">
  <img src="https://img.shields.io/badge/post-SSAO_%2B_bloom-8E0FFD?style=flat-square&labelColor=4A4B4C" alt="post, SSAO and bloom">
  <img src="https://img.shields.io/badge/skill-anatomy_3D-018BF1?style=flat-square&labelColor=4A4B4C" alt="skill, anatomy 3D">
</p>

<p align="center">
  <a href="https://0xwast3.github.io/sonocyte/"><b>Open it live</b></a>
  &nbsp;·&nbsp;
  <a href="dist/sonocyte.html">Download the HTML</a>
  &nbsp;·&nbsp;
  <a href="sound/sonocyte.mp3">Soundtrack</a>
  &nbsp;·&nbsp;
  <a href="prompt.md">Prompt</a>
</p>

<p align="center">
  <img src="docs/media/loop.gif" width="560" alt="The first 10 seconds: the levitator in full, colour pouring through the cell, then three stations in close">
</p>

## What it is

One HTML file that opens offline. On a white sheet stands an acoustic levitator: two domes lined with 91 emitters each, facing each other on two columns, a bridge across the top with an objective looking down, a long base with the driver, a fan and a front panel.

Between the domes hangs a drop of medium, and in the drop lives one cell. Nothing holds it. The emitters set up a standing wave of sound, and the drop rests in the quiet node in the middle, where the pressure from both sides cancels out. Two small beads sit in the nodes next to it.

The camera goes in and tours the cell while it works: the nucleus opens a gene, ribosomes read it, the rough ER threads the chain, the Golgi wraps it, the mitochondria pay for every step, and a vesicle opens at the membrane. Then the array shifts its phase and walks the drop one node to the right, two to the left and home again.

Under the 3D panel, three plates count it live (amino acids built, vesicles packed, how far the drop has moved) and four textbook drawings move on the same clock.

## The cell

The cell is a picture made 3D. The reference art is laid on a relief that has the cell's real shape: a dome, the raised membrane at the rim, the nucleus as a sphere, the mitochondria and vesicles standing out, and fine relief from the picture's own contrast. Seen from the front it is the picture one to one; turned, it catches the light like an object and has a back.

On top of the picture: colour that flows round the membrane, specks that twinkle, a nucleus that breathes, glass over every vesicle, bubbles on the surface and the medium drifting round it. `tools/cellmaps.py` builds every map from one image, so another cell picture gives another cell.

## The loop

| Time | What happens |
|---|---|
| 0 to 0.4 s | The whole levitator in view, the drop in node 0. |
| 0.4 to 2.5 s | A band of light runs down the model and the colours of the cell pour round its membrane. |
| 2.5 to 17.5 s | Six stations of 2.5 s, in close: nucleus, ribosomes, rough ER, Golgi body, mitochondrion, membrane. |
| 17.5 to 22.5 s | A wide run. The array walks the drop one node right, two left, one right, and the cell turns as it goes. |
| 22.5 to 25 s | Home. The last frame meets the first, so the loop has no seam. |

![The six stations](docs/media/stations.png)

<p align="center">
  <img src="docs/media/walk.gif" width="560" alt="The wide run: the drop is walked from node to node by the phase of the array">
</p>

## The drawings

In the terminal they are printed on old cream stock. Here they are in a clean set from the same code: `tools/plates.mjs` only swaps the palette.

| | |
|---|---|
| ![The standing wave](docs/media/fig-1.gif) | ![One dome seen from the drop](docs/media/fig-2.gif) |
| **The standing wave.** The pressure breathes in and out of phase, the beads tremble in their nodes, and the whole pattern slides when the drop is walked. | **One dome.** 91 emitters in six rings, each lit by its own phase. The waves close on the focus, and the focus moves with the drop. |
| ![A mitochondrion](docs/media/fig-3.gif) | ![Kinesin on a microtubule](docs/media/fig-4.gif) |
| **A mitochondrion.** The cristae sway, the matrix drifts, ATP synthase turns and ATP leaves the folds while the camera is on the mitochondrion. | **Kinesin.** Two heads walk a microtubule hand over hand, 8 nm a step, with a vesicle in tow. |

Vector versions: `docs/media/fig-1.svg` to `fig-4.svg`.

## Run it

```
npm install
npm run build
```

That writes `dist/sonocyte.html` and `docs/index.html`, the same file twice: the second is what GitHub Pages serves. Open it in any browser. Click or Space pauses, F shows the frame meter.

| | |
|---|---|
| `?t=12&lock` | Hold the frame at 12 s and keep the quality fixed. For stills. |
| `?fps` | Frame meter on from the start. |
| `?tier=2` | Start lower on the quality ladder (0 to 5). |
| `?dpr=1` | Cap the pixel ratio. |
| `?ao=0`, `?msaa=2` | Ambient occlusion off, fewer MSAA samples. |

`npm run dev` builds an unminified copy to `out/sonocyte.html`.

## Pictures and film

```
npm run setup                                      # once: Playwright and its Chromium
node tools/capture.mjs still 0.2 12                # stills of the whole page
node tools/capture.mjs sheet                       # the six stations
node tools/capture.mjs loop                        # the first 10 s as gif and mp4
node tools/capture.mjs loop --from 17.5 --seconds 5 --name walk
npm run plates                                     # the four drawings as png, svg and gif
```

Every frame is taken with `window.__seek(t)`, so the output is exact on any machine. The gif and the mp4 need `ffmpeg`.

## Sound

`sound/sonocyte.mp3` is 50 seconds, two passes of the loop, and repeats without a seam. 96 BPM, so one bar is 2.5 s and every bar is one station. G minor.

A fall of glass bells pours with the colour, the drums land at 2.5 s, a sonar ping marks every station, and each step of the drop is a glide and a ping on the exact time the picture moves it. Under it all an 808 sits between 37 and 58 Hz with drive on top, so a phone still hears it.

Every sound is made in `sound/synth.py` from sines, saws and noise: `pip install numpy scipy`, then `npm run sound`.

## How it stays smooth

- Built for 60 fps on a MacBook M4. The page watches its own frame times and steps down a six tier ladder (resolution, MSAA, AO) if frames keep running over 21 ms.
- The cell is one displaced plane and a few instanced layers, not thousands of meshes.
- The emitters, their light rings and the bubbles are instanced. Ambient occlusion runs at half resolution.
- One clock drives everything, and every period divides 25 s, which is why the loop closes exactly.

## Inside

| | |
|---|---|
| `terminal/page.html` | The sheet: header, badges, plates, drawings, footer and all the CSS. |
| `terminal/src/main.js` | Renderer, the drop, the camera path, callouts, plates and the clock. |
| `terminal/src/cell.js` | The cell: the relief, the back, the vesicles, bubbles and specks, the colour flow. |
| `terminal/src/model.js` | The levitator: base, front panel, columns, bridge, objective, domes, emitters, driver, fan, cables. |
| `terminal/src/geo.js`, `mats.js`, `env.js` | Geometry helpers, materials and glass, the studio light. |
| `terminal/src/post.js` | The passes: MSAA, SSAO, bloom, a neutral tone curve that keeps the colour, the scan line. |
| `terminal/src/timeline.js` | The 25 s loop: the band of light, the stations, the walk of the drop, the camera spline. |
| `terminal/src/figures.js` | The four drawings and their motion. |
| `terminal/src/text.js` | Every word the 3D panel and the footer show. |
| `terminal/assets/cell/` | The cell maps: colour, mask, depth, normals. |
| `tools/` | Build, capture, drawings, cell maps. |
| `sound/` | The soundtrack and the script that makes it. |
| `prompt.md` | The brief that builds all of this from a blank sheet. |

## Credits

Built with [three.js](https://threejs.org) (MIT). Fonts: Inter and JetBrains Mono (SIL Open Font License), embedded in the file. The Gemini and GitHub marks in the corner belong to their owners.

Made by [@0xwast3](https://x.com/0xwast3). MIT licence.
