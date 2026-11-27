# sonocyte prompt

The brief that builds sonocyte from a blank sheet. Paste everything under the line into Claude Code (or any coding agent that can run a browser) in an empty folder, together with your cell picture. Change the parts in [brackets] for your own version.

If you have the anatomy 3D skill installed, tell the agent to use it for every metal part.

---

Build **sonocyte**: one HTML file, 1028 × 1440, that opens offline and shows an acoustic levitator holding a drop of medium with one living cell inside, running live in three.js on a 25 second loop. Nothing may be a video or a downloaded model. Every part is written as code; the only picture is the cell art I attach.

## 1. The sheet

- White paper `#FFFFFF` and Primer greys only: muted background `#F6F8FA`, disabled background `#EFF2F5`, borders `#D0D7DE`, text `#1F2328`, muted text `#656D76`, subtle text `#8C959F`.
- Fonts: Inter (variable) and JetBrains Mono, embedded as base64. No request may leave the file.
- Laid out at 1028 × 1440 and scaled to fit the window.

| y | Block |
|---|---|
| 53 | Top left: [two marks], 38 px each, 13 px apart. Top right at 56: two mono lines in caps, `[Google AI Studio · Gemini]` and `[Acoustic levitation · 40 kHz]`. |
| 86 | The repo line, centred: a 54 px mark (light grey circle, a 5 × 5 identicon in violet `#A24DE8`), **sonocyte** in Inter 600 at 50 px, a **Public** pill. Mark and pill sit on the middle of the word, measured on the glyphs. |
| 158 | **Can sound hold a living cell?** in Inter 600 at 23 px, then three lines at 14.6 / 22.4 px in muted grey. |
| 278 | Five badges, centred, 7 px apart. |
| 312 | The 3D panel, full width, 700 px tall, no frame. Its edges fade into the paper when the camera is close. |
| 1022 | Three text plates. |
| 1112 | Four drawings. |
| 1390 | The footer. |

## 2. Badges

Flat and square, 24 px tall, no icons, no radius, white Inter 11.6 px. Name half `#4A4B4C`, value half in colour.

| Name | Value | Colour |
|---|---|---|
| three.js | r170 | `#FAB903` |
| WebGL 2 | GLSL 3.0 | `#10C521` |
| PBR | iridescence | `#00C1FE` |
| post | SSAO + bloom | `#8E0FFD` |
| skill | anatomy 3D | `#018BF1` |

## 3. The levitator

The sound axis runs left to right, so the whole model is wide and fills the panel. On the first frame the whole levitator is in view and fills almost all of the panel, the cell large in the middle; the paper still shows round it.

- A long base, 5 × 1.5, on levelling feet. Front panel: a small screen (`40.0 kHz` and the drop's position), two knurled knobs, a toggle, eight LEDs that chase in rainbow colours, a label plate.
- Two columns and a bridge across the top: a frame. A ruler up the inside of each column, clamp screws, cable clips.
- An objective hanging from the middle of the bridge, looking down at the drop, with a ring light.
- Two domes facing each other: graphite cups, chrome lips with twelve bolts, pale backs, a hub into each column. 91 emitters in six rings (1, 6, 12, 18, 24, 30) on each inner face, chrome cans with mesh faces and a thin light ring each, lit by its own phase.
- A driver box at the back with chips, a heatsink and a turning fan; cables from each dome down to it.
- A glass catch dish on the base under the drop. The drop never touches it; only its soft shadow does.
- Two small beads held in the nodes either side of the drop, faint rings marking the nodes.

Look: brushed and anodised aluminium, chrome, graphite, rubber, PBR materials, a studio environment, soft shadows, ambient occlusion.

## 4. The drop and the cell

- The drop: clear medium, a little flattened along the sound axis, a fresnel glass skin with a faint iridescent rim, wobbling gently.
- The cell: copy my picture **one to one**. Bake four maps from it with a script (colour, cut out mask from the white background, depth, normals). The depth is designed: a dome, the membrane raised at the rim, the nucleus as a sphere, the mitochondria and vesicles standing out, fine relief from the picture's own local contrast.
- Lay the picture on a densely subdivided plane displaced by the depth, with the normals for gloss and the picture as emitted light, so it reads exactly as drawn and still catches the light when it turns. Behind it, the back half of a sphere wearing the membrane band of the picture.
- Add, in 3D: glass over every vesicle of the picture, bubbles on the surface, fine specks drifting in the drop.
- Keep it alive: colour flows round the membrane, bright specks twinkle, the nucleus breathes, a slow swell runs round the rim, the cell turns a little in the drop.
- Use a neutral tone curve (Khronos PBR Neutral) so the colours stay as saturated as the picture.

## 5. The loop, 25 seconds, no explosions

| Time | What happens |
|---|---|
| 0 to 0.4 s | The whole levitator, the drop in node 0. |
| 0.4 to 2.5 s | A band of light runs down the whole model, and the colours of the cell pour round its membrane. |
| 2.5 to 17.5 s | Six stations of 2.5 s: nucleus, ribosomes, rough ER, Golgi body, mitochondrion, membrane. In close, but never so close that the paper disappears. |
| 17.5 to 22.5 s | A wide run round the model. The array walks the drop one node right, two left, one right, back to the centre, and the cell turns as it goes. A second band of light at the start. |
| 22.5 to 25 s | Home to the first frame. |

- One clock, `t` from 0 to 25. Every period divides 25, so frame 24.999 meets frame 0.
- The camera follows a monotone spline through its poses, with no overshoot.
- A thin scan line in the colours of the membrane crosses the panel every 5 s.
- Expose `window.__seek(t)` that renders exactly the frame at `t`, and read `?t=` and `?lock` from the address.

## 6. Callouts

Eight numbered dots: Nucleus, Ribosomes, Rough ER, Golgi body, Mitochondrion, Membrane, Emitter dome, Node bead. Black with a white ring; the one the camera is on turns red and shows a mono label chip. They leave just before the seam and come back one by one with the band of light.

## 7. Three text plates

Three columns, no boxes: a mono number with a dot, a title, a live value on the right, two lines of text, a ruled progress bar.

| | Title | Value | Text |
|---|---|---|---|
| 01 | Build | 0 to 312 aa | The nucleus copies a gene, ribosomes string it into protein. |
| 02 | Pack | 0/9 to 9/9, then `out` | The Golgi wraps it in vesicles, mitochondria pay for it in ATP. |
| 03 | Hold | the drop's offset, `+0.00 mm` | Two domes push from both sides, the drop rests in the quiet node. |

Build is lit on the first three stations, Pack on the next two, Hold on the membrane, the first frames and the run. Everything counts back before the seam.

## 8. Four drawings

Textbook plates in SVG, 200 × 150 each, numbered leaders, captions under them, square corners, no header bars. Printed on old stock: `#F2E7CE`, a `#DCCDAB` border, sepia ink `#2B2520`, fine ink dust and slow stains of age, edges a touch darker.

1. **The standing wave.** Emitters at both ends, the pressure curve breathing in and out of phase, nodes N and antinodes A, the drop in the middle node, beads in the others. The pattern slides when the drop is walked.
2. **One dome, seen from the drop.** 91 emitters in six rings lit by their phase, waves closing on a focus that moves with the drop.
3. **A mitochondrion in section.** Outer and inner membrane, swaying cristae, a drifting matrix, ATP synthase turning, ATP leaving the folds.
4. **Kinesin on a microtubule.** Two heads walking hand over hand, 8 nm a step, the track running past, a vesicle in tow.

## 9. Footer

Three mono items in caps: `Acoustic · Live 3D`, `Hold, build, pack, release`, and a status line that follows the loop (`NUCLEUS · a gene opens, mRNA leaves by a pore`, `ARRAY · phase shifts, the node walks right`, and so on).

## 10. It must not lag

- 60 fps on a MacBook M4, with a frame meter on the F key.
- Cap the pixel ratio at 2; step down a ladder of quality tiers when frames keep running over 21 ms.
- Ambient occlusion at half resolution. Instance everything that repeats. No allocations inside the frame.

## 11. Check before you hand it over

1. Render headless at t = 0.2, 6.2, 11.2, 16.2, 19 and 23.6 and look at every frame: the first frame fills the panel, nothing clipped, labels apart, the cell exactly like the picture from the front.
2. Compare t = 0.001 with t = 24.999.
3. No errors in the console.
4. Click or Space pauses, F shows the meter.

Deliver one file, `sonocyte.html`, with fonts, pictures and three.js inlined.
