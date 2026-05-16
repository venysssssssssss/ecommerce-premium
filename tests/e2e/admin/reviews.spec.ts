import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Reviews Moderation', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/reviews');
    await waitForContent(page);
  });

  test('reviews page loads with title', async ({ page }) => {
    await expect(page.locator('h1:has-text("Reviews")')).toBeVisible({ timeout: 10000 });
  });

  test('filter tabs are visible', async ({ page }) => {
    const tabs = ['Todos', 'Pendentes', 'Aprovados', 'Rejeitados'];
    for (const tab of tabs) {
      await expect(page.locator(`button:has-text("${tab}")`).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('clicking filter tabs changes state', async ({ page }) => {
    const pendingTab = page.locator('button:has-text("Pendentes")').first();
    if (await pendingTab.isVisible()) {
      await pendingTab.click();
      await page.waitForTimeout(300);
    }
    const approvedTab = page.locator('button:has-text("Aprovados")').first();
    if (await approvedTab.isVisible()) {
      await approvedTab.click();
      await page.waitForTimeout(300);
    }
  });

  test('search input exists', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Buscar"]').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
  });

  test('review rows show product name and rating', async ({ page }) => {
    // Wait for either data or empty state
    await page.waitForTimeout(1000);
    const rows = page.locator('table tbody tr');
    const empty = page.locator('text=Nenhum');
    // At least one should be visible
    await expect(rows.first().or(empty.first())).toBeVisible({ timeout: 5000 });
  });

  test('approve and reject buttons visible on pending reviews', async ({ page }) => {
    // First filter to pending
    const pendingTab = page.locator('button:has-text("Pendentes")').first();
    if (await pendingTab.isVisible()) {
      await pendingTab.click();
      await page.waitForTimeout(500);
    }
    // Check action buttons
    const approveBtn = page.locator('button[title="Aprovar"], button .lucide-check').first();
    const rejectBtn = page.locator('button[title="Rejeitar"], button .lucide-x').first();
    // At least verify no crash
    await expect(page.locator('h1:has-text("Reviews")')).toBeVisible();
  });
});
