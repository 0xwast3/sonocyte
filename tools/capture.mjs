#!/usr/bin/env node
// Render the built terminal on a fixed clock: stills, a sheet of the six stations, or the whole loop as gif and mp4.
//
//   node tools/capture.mjs still 0.2 12 20        # docs/media/still-0.2.png ... the whole page, 1028 x 1440
//   node tools/capture.mjs still 12 --panel       # only the 3D panel, 1028 x 700
//   node tools/capture.mjs sheet                  # docs/media/stations.png, the six close ups in a 3 x 2 grid
//   node tools/capture.mjs loop                   # docs/media/loop.gif and loop.mp4: the first 10 s, colour pour to station three
//   node tools/capture.mjs loop --seconds 25      # the whole loop (it closes on itself, so the gif repeats cleanly)
//   node tools/capture.mjs loop --from 2.5 --fps 15 --width 720
//
// Runs dist/sonocyte.html (npm run build first). The page is seeked with window.__seek(t), so every frame is
// exact whatever the machine. Software GL by default, so the output matches anywhere; --gpu to use the GPU.
// gif and mp4 need ffmpeg on the PATH.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEDIA = path.join(ROOT, 'docs', 'media');
const PAGE = pathToFileURL(path.join(ROOT, 'dist', 'sonocyte.html')).href + '?t=0&lock';
const W = 1028, H = 1440, PANEL = { x: 0, y: 312, width: 1028, height: 700 };
const STATIONS = [3.75, 6.25, 8.75, 11.25, 13.75, 16.25];          // the middle of each 2.5 s station

const argv = process.argv.slice(2);
const mode = argv[0];
const flag = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const VALUED = ['--fps', '--width', '--scale', '--seconds', '--from', '--name'];
const times = argv.slice(1).filter((a, i, all) => !a.startsWith('--') && !VALUED.includes(all[i - 1])).map(Number);

async function open(scale = 1) {
  const args = flag('gpu') ? ['--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ args, executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto(PAGE);
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  return { browser, page };
}
async function shoot(page, t, file, clip) {
  await page.evaluate((t) => window.__seek(t), t);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: file, clip });
}
fs.mkdirSync(MEDIA, { recursive: true });

if (mode === 'still') {
  const { browser, page } = await open(Number(opt('scale', 1)));
  for (const t of times.length ? times : [0.2]) {
    const file = path.join(MEDIA, `${flag('panel') ? 'panel' : 'still'}-${t}.png`);
    await shoot(page, t, file, flag('panel') ? PANEL : undefined);
    console.log(file);
  }
  await browser.close();
} else if (mode === 'sheet') {
  // six close ups, laid out by the browser itself so nothing else needs installing
  const { browser, page } = await open(1);
  const tiles = [];
  for (const t of STATIONS) {
    const f = path.join(ROOT, 'out', `station-${t}.png`);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    await shoot(page, t, f, PANEL);
    tiles.push('data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
  }
  const names = ['Nucleus', 'Ribosomes', 'Rough ER', 'Golgi body', 'Mitochondrion', 'Membrane'];
  await page.setViewportSize({ width: 1560, height: 760 });
  await page.setContent(`<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px;font:500 13px/1 system-ui,sans-serif">
    ${tiles.map((s, i) => `<figure style="margin:0;position:relative"><img src="${s}" style="display:block;width:100%;aspect-ratio:1028/700;object-fit:cover">
    <figcaption style="position:absolute;left:10px;bottom:10px;padding:5px 8px;background:#fff;color:#1F2328;border:1px solid #D0D7DE">${String(i + 1).padStart(2, '0')} ${names[i]}</figcaption></figure>`).join('')}</body>`);
  const file = path.join(MEDIA, 'stations.png');
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
  await browser.close();
} else if (mode === 'loop') {
  const fps = Number(opt('fps', 12)), width = Number(opt('width', 560));
  const secs = Number(opt('seconds', 10)), from = Number(opt('from', 0));
  const dir = path.join(ROOT, 'frames');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const { browser, page } = await open(1);
  const n = Math.round(secs * fps), t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await shoot(page, from + i / fps, path.join(dir, `f${String(i).padStart(4, '0')}.png`));
    if (i % 25 === 0) console.log(`frame ${i} of ${n}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  await browser.close();
  const src = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.png')];
  const name = opt('name', 'loop');
  const gif = path.join(MEDIA, name + '.gif'), mp4 = path.join(MEDIA, name + '.mp4');
  execFileSync('ffmpeg', [...src, '-vf', `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle`, gif]);
  execFileSync('ffmpeg', [...src, '-vf', 'scale=1028:1440,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-movflags', '+faststart', mp4]);
  console.log(gif, mp4);
} else {
  console.log('usage: node tools/capture.mjs still|sheet|loop [times] [--panel] [--fps n] [--width px] [--gpu]');
}
