// Contact sheet da landing em 3 breakpoints × atos da nova narrativa.
// Uso: node scripts/shoot-page.mjs
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../..', '.design', 'reviews');
await mkdir(out, { recursive: true });

const VIEWS = [
  ['1440x1000', { width: 1440, height: 1000 }],
  ['1024x1366', { width: 1024, height: 1366 }],
  ['390x844', { width: 390, height: 844 }],
];
const STOPS = [
  'hero',
  'venda',
  'pipeline',
  'vitrines',
  'assistida',
  'sala',
  'insights',
  'relacionamento',
  'plataforma',
  'planos',
  'final',
];

const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
});
for (const [name, vp] of VIEWS) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto('http://localhost:3020', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2600);
  for (const stop of STOPS) {
    if (stop === 'hero') await page.evaluate(() => window.scrollTo(0, 0));
    else if (stop === 'final') await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    else await page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ block: 'center' }), stop);
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(out, `${name}-${stop}.jpg`), type: 'jpeg', quality: 72 });
  }
  await page.close();
  console.log('done', name);
}
await browser.close();
