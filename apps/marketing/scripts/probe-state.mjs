import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));
await page.goto('http://localhost:3020/?debug3d', { waitUntil: 'networkidle' });
await page.waitForTimeout(2800);
const stops = { hero: 0, flow: '#como', insight: '#insights', control: '#plataforma', stores: '#vitrines', calm: '#planos', final: null };
for (const [k, sel] of Object.entries(stops)) {
  await page.evaluate((s) => (s ? document.querySelector(s)?.scrollIntoView({ block: "center", behavior: "instant" }) : window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })), sel);
  await page.evaluate(() => new Promise((r) => { let f = 0; const step = () => (++f > 30 ? r(0) : requestAnimationFrame(step)); step(); }));
  const w = await page.evaluate(() => { const s = window.__fs; return s && Object.fromEntries(Object.entries(s.w).map(([a, b]) => [a, +b.toFixed(2)])); });
  console.log(k, JSON.stringify(w));
}
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
