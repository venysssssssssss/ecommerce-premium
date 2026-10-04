import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text().slice(0, 160)));
page.on('pageerror', (e) => console.log('PAGEERROR:', String(e).slice(0, 160)));
await page.goto('http://localhost:3020', { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
const info = await page.evaluate(() => ({
  canvas: !!document.querySelector('#fs-canvas canvas'),
  webgl: (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } })(),
}));
console.log(JSON.stringify(info));
await browser.close();
