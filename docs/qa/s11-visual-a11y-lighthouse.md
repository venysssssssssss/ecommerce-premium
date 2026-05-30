# S11 Visual / A11y / Lighthouse Baseline — 2026-05-30

## Playwright visual + a11y smoke

Spec: `tests/e2e/sprint11-visual-a11y.spec.ts`

Coverage:

- Templates simulated via `html[data-template]`: Hangar, Obra, Bossa.
- Desktop snapshots: home, PLP, PDP, cart, checkout.
- Mobile snapshots: home, PDP, checkout.
- Critical a11y smoke per visited page:
  - no image without `alt`;
  - form controls have accessible names via label/aria/placeholder/wrapping label;
  - buttons/links have accessible names;
  - main content has at least one `h1`.

Validation commands run:

```bash
cd tests/e2e && npx playwright test sprint11-visual-a11y.spec.ts --update-snapshots
cd tests/e2e && npx playwright test sprint11-visual-a11y.spec.ts
```

Result: `2 passed, 2 skipped` (desktop test runs only on chromium project; mobile test runs only on mobile project).

## Lighthouse desktop baseline

Commands run against `next start -p 3000` and local API on `:8000`:

```bash
npx lighthouse http://localhost:3000/ --quiet --preset=desktop --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,seo --output=json --output-path=/tmp/s11-lh-home-desktop.json
npx lighthouse http://localhost:3000/produtos/capinha-transparente-samsung-a15 --quiet --preset=desktop --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,seo --output=json --output-path=/tmp/s11-lh-pdp-desktop.json
npx lighthouse http://localhost:3000/checkout/1fe1523f-154e-4563-aa48-c38406d478bf --quiet --preset=desktop --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,seo --output=json --output-path=/tmp/s11-lh-checkout-desktop.json
```

Scores:

| Page | Performance | Accessibility | SEO | Status |
|---|---:|---:|---:|---|
| Home | 99 | 96 | 100 | Pass |
| PDP | 98 | 96 | 100 | Pass |
| Checkout | 99 | 100 | 63 | SEO exception |

Checkout notes:

- SEO is reduced because `robots.txt` intentionally disallows `/checkout/` for private transactional pages.
- Performance/CLS was fixed with a stable checkout skeleton and reserved page height during cart hydration.
- Contrast, heading order, search button accessible-name mismatch and checkout target spacing were fixed; accessibility score is now 100 on checkout desktop.

Follow-up recommended before marking the global Lighthouse gate:

1. Decide whether the sprint SEO target should exclude private checkout routes or use a public checkout preview route. Current product posture keeps `/checkout/` blocked in `robots.txt`, so SEO remains 63 by design.
2. If the business chooses crawlable checkout previews, run Lighthouse against that preview route instead of a real cart checkout URL.
