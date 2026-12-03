// Checks one page in headless Chromium: console errors, screenshots at several scroll positions, with mouse movement.
// node tools/check.mjs c/anchoring-effect [--steps 4] [--click x,y] [--mobile]
// Screenshots go to .check/{slug}/. Prints a JSON summary.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const target = (args.find(a => !a.startsWith('--')) || '').replace(/^\/|\/$/g, '');
const opt = name => { const i = args.indexOf('--' + name); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const steps = +opt('steps') || 4;
const clicks = (opt('click') && opt('click') !== true) ? opt('click').split(';').map(s => s.split(',').map(Number)) : [];

function findChrome() {
  const base = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const dirs = fs.existsSync(base) ? fs.readdirSync(base) : [];
  for (const d of dirs.filter(d => d.startsWith('chromium_headless_shell')).sort().reverse()) {
    const p = path.join(base, d, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  for (const d of dirs.filter(d => d.startsWith('chromium-')).sort().reverse()) {
    const p = path.join(base, d, 'chrome-mac-arm64', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chromium not found in ~/Library/Caches/ms-playwright');
}

const server = await serve(0);
const port = server.address().port;
const outDir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '.check', target.replace(/\//g, '_') || 'home');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
const shots = [];
async function run(viewport, tag) {
  const page = await browser.newPage({ viewport });
  page.on('console', m => { if (m.type() === 'error') errors.push(`[${tag}] console: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${tag}] pageerror: ${e.message}`));
  page.on('requestfailed', r => errors.push(`[${tag}] requestfailed: ${r.url()}`));
  await page.goto(`http://127.0.0.1:${port}/${target ? target + '/' : ''}`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const n = tag === 'mobile' ? 2 : steps;
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : Math.round(total * i / (n - 1));
    await page.evaluate(y => scrollTo(0, y), y);
    await page.waitForTimeout(500);
    const { width: w, height: h } = viewport;
    for (let k = 0; k <= 24; k++) await page.mouse.move(w * (.15 + .7 * k / 24), h * (.35 + .3 * Math.sin(k / 3)));
    for (const [cx, cy] of (i === 0 ? clicks : [])) { await page.mouse.click(cx, cy); await page.waitForTimeout(400); }
    await page.waitForTimeout(900);
    const file = path.join(outDir, `${tag}-${i}.png`);
    await page.screenshot({ path: file });
    shots.push(file);
  }
  await page.close();
}
try {
  await run({ width: 1440, height: 900 }, 'desktop');
  if (opt('mobile') !== null || true) await run({ width: 390, height: 844 }, 'mobile');
} finally {
  await browser.close();
  server.close();
}
console.log(JSON.stringify({ page: target || '/', errors: [...new Set(errors)], shots }, null, 2));
process.exit(errors.length ? 1 : 0);
