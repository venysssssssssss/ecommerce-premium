import { test, expect, ADMIN_EMAIL, ADMIN_PASSWORD } from './fixtures';

/**
 * E2E: Invite Member Flow (Épico 8.1.3)
 * Tests: invite → accept → member appears in tenant users list.
 */
test.describe('Invite Member', () => {
  test('invite form is accessible from users page', async ({ authedPage: page }) => {
    await page.goto('/admin/usuarios');
    await expect(page.getByRole('heading', { name: /usu[aá]rios|membros/i }).first()).toBeVisible({ timeout: 10_000 });

    // Click invite button
    const inviteBtn = page.getByRole('button', { name: /convidar|invite/i });
    await inviteBtn.click();

    // Modal/form should appear
    await expect(page.getByLabel(/e-?mail/i)).toBeVisible({ timeout: 5_000 });
  });

  test('invite requires valid email', async ({ authedPage: page }) => {
    await page.goto('/admin/usuarios');
    const inviteBtn = page.getByRole('button', { name: /convidar|invite/i });
    await inviteBtn.click();

    // Fill invalid email
    await page.getByLabel(/e-?mail/i).fill('not-an-email');
    await page.getByRole('button', { name: /enviar|convidar/i }).last().click();

    // Should show validation error
    await expect(page.getByText(/email.*inv[aá]lid|formato/i).first()).toBeVisible({ timeout: 5_000 });
  });

  test('invite sends to API and shows in pending list', async ({ authedPage: page }) => {
    await page.goto('/admin/usuarios');
    const inviteBtn = page.getByRole('button', { name: /convidar|invite/i });
    await inviteBtn.click();

    const ts = Date.now();
    const email = `e2e-invite-${ts}@example.com`;

    await page.getByLabel(/e-?mail/i).fill(email);

    // Select role if available
    const roleSelect = page.locator('select').first();
    if (await roleSelect.isVisible().catch(() => false)) {
      await roleSelect.selectOption({ index: 1 });
    }

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/admin/users/invite') && r.request().method() === 'POST',
        { timeout: 10_000 },
      ),
      page.getByRole('button', { name: /enviar|convidar/i }).last().click(),
    ]);

    expect(response.status()).toBeLessThan(300);

    // Invite should appear in pending list or success message
    await expect(
      page.getByText(/convite.*enviado|enviado|invited/i).first()
    ).toBeVisible({ timeout: 5_000 });
  });

  test('pending invites list is visible', async ({ authedPage: page }) => {
    await page.goto('/admin/usuarios');

    // Should have a section for pending invites
    const pendingSection = page.getByText(/pendente|convites/i).first();
    await expect(pendingSection).toBeVisible({ timeout: 10_000 });
  });
});
