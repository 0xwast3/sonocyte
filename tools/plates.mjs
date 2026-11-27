#!/usr/bin/env node
// The four drawings from under the 3D panel, redrawn clean for the repo: white stock, Primer greys, the violet of the mark.
// Same code as the page (terminal/src/figures.js), only the palette is swapped, and the same clock drives them.
//
//   node tools/plates.mjs              # docs/media/fig-1.png ... fig-4.png, fig-N.svg and fig-N.gif (the 25 s loop)
//   node tools/plates.mjs --still      # pictures only, no gifs
//   node tools/plates.mjs --at 13.9    # the moment the stills are taken
import * as esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEDIA = path.join(ROOT, 'docs', 'media');
const argv = process.argv.slice(2);
const AT = argv.includes('--at') ? Number(argv[argv.indexOf('--at') + 1]) : 13.9;
const FPS = 12, CARD = 480;

const MODERN = { INK: '#1F2328', MUTED: '#656D76', SUBTLE: '#A0A8B2', LINE: '#D0D7DE', FILL: '#F6F8FA', FILL2: '#F3ECFE', LIGHT: '#FFFFFF', HOT: '#A24DE8' };
const CAPTIONS = [
  ['The standing wave.', '1 emitter, 2 node, 3 antinode, 4 the drop in the middle node, 5 a bead in the next one.'],
  ['One dome, seen from the drop.', '1 emitter, 91 of them in six rings, 2 rim, 3 wavefront, 4 focus.'],
  ['A mitochondrion in section.', '1 outer membrane, 2 inner membrane, 3 crista, 4 matrix, 5 ATP synthase.'],
  ['Kinesin on a microtubule.', '1 microtubule, 2 head, 3 stalk, 4 vesicle, carried 8 nm with every step.']
];

const src = path.join(ROOT, 'terminal', 'src');
const app = (await esbuild.build({
  stdin: {
    resolveDir: src, contents: `
      import { useTheme, buildFigures, updateFigures } from './figures.js';
      import { stationAt, dropAt } from './timeline.js';
      useTheme(${JSON.stringify(MODERN)});
      const F = buildFigures(document);
      const scan = (t) => { const p = (((t - 0.6) % 5) + 5) % 5; return p < 3.4 ? -0.06 + 1.4 * p / 3.4 : 9; };
      window.__seek = (t) => updateFigures(F, t, stationAt(t), dropAt(t).dx, scan(Math.max(0, t - 0.5)));
      window.__seek(0); window.__ready = true;`
  },
  bundle: true, format: 'iife', write: false, nodePaths: [path.join(ROOT, 'node_modules')], logLevel: 'warning'
})).outputFiles[0].text;

const inter = fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${inter}) format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}
body{background:#fff;padding:20px;display:grid;grid-template-columns:repeat(2,${CARD}px);gap:20px;font-family:Inter,sans-serif;-webkit-font-smoothing:antialiased}
.figc{width:${CARD}px;background:#fff;border:1px solid #D0D7DE}
.figc .draw{padding:14px 10px 6px;border-bottom:1px solid #D0D7DE;
  background:radial-gradient(circle,#DCE1E6 .9px,transparent 1.1px) 7px 7px/14px 14px,linear-gradient(#FFFFFF,#FAFBFC)}
.figc svg{display:block;width:100%;height:auto;aspect-ratio:200/150}
.figc p{padding:12px 16px 14px;height:68px;font:400 13px/20px Inter;color:#656D76}
.figc p b{font-weight:600;color:#1F2328}
</style>
${CAPTIONS.map(([b, r]) => `<figure class="figc"><div class="draw"><svg viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg"></svg></div><p><b>${b}</b> ${r}</p></figure>`).join('\n')}
<script>${app.replace(/<\/script/gi, '<\\/script')}</script>`;

fs.mkdirSync(MEDIA, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const page = await browser.newPage({ viewport: { width: CARD * 2 + 60, height: 1400 }, deviceScaleFactor: 2.5 });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.setContent(html);
await page.waitForFunction('window.__ready === true');
await page.evaluate(() => document.fonts.ready);
const cards = await page.$$('.figc');

// stills and vectors
await page.evaluate((t) => window.__seek(t), AT);
for (let i = 0; i < 4; i++) {
  await cards[i].screenshot({ path: path.join(MEDIA, `fig-${i + 1}.png`) });
  const svg = await page.evaluate((i) => document.querySelectorAll('.figc svg')[i].outerHTML, i);
  fs.writeFileSync(path.join(MEDIA, `fig-${i + 1}.svg`), svg.replace('<svg ', '<svg width="800" height="600" style="background:#fff" '));
}
console.log('fig-1..4.png and .svg at t =', AT);

// the loop, one gif per drawing
if (!argv.includes('--still')) {
  const dir = path.join(ROOT, 'frames', 'plates');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const p1 = await browser.newPage({ viewport: { width: CARD * 2 + 60, height: 1400 }, deviceScaleFactor: 1 });
  await p1.setContent(html); await p1.waitForFunction('window.__ready === true'); await p1.evaluate(() => document.fonts.ready);
  const c1 = await p1.$$('.figc');
  const n = 25 * FPS;
  for (let f = 0; f < n; f++) {
    await p1.evaluate((t) => window.__seek(t), f / FPS);
    for (let i = 0; i < 4; i++) await c1[i].screenshot({ path: path.join(dir, `p${i + 1}-${String(f).padStart(4, '0')}.png`) });
  }
  for (let i = 0; i < 4; i++) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, `p${i + 1}-%04d.png`),
      '-vf', 'split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', path.join(MEDIA, `fig-${i + 1}.gif`)]);
  }
  console.log('fig-1..4.gif,', n, 'frames each');
}
await browser.close();
