// Pesos de cena por posição de scroll (inspect __fs via ?debug3d).
// Uso: node scripts/probe-state.mjs
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto('http://localhost:3020/?debug3d', { waitUntil: 'networkidle' });
await page.waitForTimeout(2800);
const stops = {
  hero: null,
  sale: '#venda', pix: '#pipeline', stores: '#vitrines', assisted: '#assistida',
  room: '#sala', insight: '#insights', loop: '#relacionamento', scale: '#plataforma',
  onboarding: '#comecar', planos: '#planos', final: null, // final = bottom
};
for (const [k, sel] of Object.entries(stops)) {
  if (k === 'final') {
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  } else if (sel) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center', behavior: 'instant' }), sel);
  } else {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }
  await page.evaluate(() => new Promise((r) => { let f = 0; const step = () => (++f > 30 ? r(0) : requestAnimationFrame(step)); step(); }));
  const w = await page.evaluate(() => { const s = window.__fs; return s && Object.fromEntries(Object.entries(s.w).map(([a, b]) => [a, +b.toFixed(2)])); });
  console.log(k, JSON.stringify(w));
}
await browser.close();
