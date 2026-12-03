// Screenshots the opening of every page and stitches them into one overview sheet: node tools/sheet.mjs [--mobile]
// Images go to .check/sheet/, the sheet to .check/sheet/sheet.png. Prints console errors per page.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
import { CONCEPTS } from '../assets/concepts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mobile = process.argv.includes('--mobile');
const vp = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const out = path.join(ROOT, '.check', mobile ? 'sheet-mobile' : 'sheet');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });

const exe = fs.readdirSync(path.join(process.env.HOME, 'Library/Caches/ms-playwright'))
  .filter(d => d.startsWith('chromium_headless_shell')).sort().reverse()
  .map(d => path.join(process.env.HOME, 'Library/Caches/ms-playwright', d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))[0];
const server = await serve(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pages = [{ slug: '', title: 'Home' }, ...CONCEPTS];
const errors = {};
let i = 0;
async function worker() {
  while (i < pages.length) {
    const p = pages[i++];
    const page = await browser.newPage({ viewport: vp });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await page.goto(`${base}/${p.slug ? 'c/' + p.slug + '/' : ''}`, { waitUntil: 'load' });
    for (let k = 0; k < 12; k++) { await page.mouse.move(vp.width * (.3 + k * .04), vp.height * .5); await page.waitForTimeout(150); }
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, `${p.slug || 'home'}.png`) });
    if (errs.length) errors[p.slug || 'home'] = [...new Set(errs)];
    await page.close();
  }
}
await Promise.all([worker(), worker(), worker()]);

const cols = mobile ? 8 : 4, cw = mobile ? 195 : 480, ch = mobile ? 422 : 300;
const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:4px;font:12px sans-serif;color:#ddd">` +
  pages.map(p => `<div><img src="${base}/.check/${path.basename(out)}/${p.slug || 'home'}.png" style="width:${cw}px;height:${ch}px;display:block"><div style="padding:2px 4px">${p.title}</div></div>`).join('') + '</body>';
const sheet = await browser.newPage({ viewport: { width: cols * (cw + 4), height: 400 } });
await sheet.setContent(html);
await sheet.waitForLoadState('networkidle');
await sheet.screenshot({ path: path.join(out, 'sheet.png'), fullPage: true });
await browser.close(); server.close();
console.log(JSON.stringify({ sheet: path.join(out, 'sheet.png'), errors }, null, 2));
