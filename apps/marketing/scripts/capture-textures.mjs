// Captura texturas de UI reais para as cenas 3D do marketing.
// Fontes: templates reais de vitrine (frontend-design/shop-templates/*.html)
// + snapshot e2e real do admin. Saída: public/captures/*.webp
// Uso: node scripts/capture-textures.mjs
import { chromium } from '@playwright/test';
import { copyFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const out = path.join(here, '../public/captures');
await mkdir(out, { recursive: true });

const TEMPLATES = [
  ['hangar', 'frontend-design/shop-templates/Hangar.html', 'dark'],
  ['obra', 'frontend-design/shop-templates/Obra.html', 'light'],
  ['bossa', 'frontend-design/shop-templates/Bossa.html', 'light'],
  ['editorial', 'Vitrine Editorial.html', 'light'],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const [name, rel] of TEMPLATES) {
  const file = path.join(root, rel);
  try {
    await page.goto(`file://${file}`, { waitUntil: 'networkidle', timeout: 15000 });
  } catch {
    await page.goto(`file://${file}`, { waitUntil: 'load' });
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, `store-${name}.jpg`), type: 'jpeg', quality: 82 });
  console.log('captured', name);
}
await browser.close();

// Snapshot real do admin (gerado pelo e2e de regressão visual)
const adminSnap = path.join(
  root,
  'apps/admin/e2e/10-visual-regression.spec.ts-snapshots/admin-dashboard-light-chromium-linux.png',
);
await copyFile(adminSnap, path.join(out, 'admin-dashboard.png'));
console.log('copied admin-dashboard.png');
