#!/usr/bin/env node
// Build the terminal into one offline HTML file: the page, its fonts and pictures, three.js and every module.
//
//   node tools/build.mjs           # dist/sonocyte.html and docs/index.html, minified
//   node tools/build.mjs --dev     # out/sonocyte.html, readable, for working on it
//
// The file opens straight from disk, nothing is fetched at runtime.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TERM = path.join(ROOT, 'terminal');
const NM = path.join(ROOT, 'node_modules');
const dev = process.argv.includes('--dev');
const b64 = (p) => fs.readFileSync(p).toString('base64');

const app = (await esbuild.build({
  entryPoints: [path.join(TERM, 'src', 'main.js')], bundle: true, format: 'esm', minify: !dev, write: false,
  loader: { '.webp': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' },
  nodePaths: [NM], target: 'es2022', legalComments: 'none', logLevel: 'warning'
})).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const font = (family, weight, file) =>
  `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64(path.join(NM, file))}) format("woff2")}`;
const fonts = [
  font('Inter', '100 900', '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  font('JetBrains Mono', '400', '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'),
  font('JetBrains Mono', '500 600', '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2')
].join('\n');

const html = fs.readFileSync(path.join(TERM, 'page.html'), 'utf8')
  .replace('/*FONTS*/', () => fonts)
  .replace('/*SCRIPT*/', () => app)
  .replace(/assets\/([\w-]+)\.png/g, (m, n) => 'data:image/png;base64,' + b64(path.join(TERM, 'assets', n + '.png')));

const outs = dev ? ['out/sonocyte.html'] : ['dist/sonocyte.html', 'docs/index.html'];
for (const o of outs) {
  fs.mkdirSync(path.dirname(path.join(ROOT, o)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, o), html);
}
console.log(outs.join(', '), (html.length / 1024).toFixed(0) + ' KB');
