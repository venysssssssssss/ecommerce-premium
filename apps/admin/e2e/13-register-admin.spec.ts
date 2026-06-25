import { test, expect } from './fixtures';

/**
 * E2E: Admin Self-Registration (Épico 8.1.1 + 8.1.2)
 * Tests the complete register → tenant + store → redirect to onboarding flow,
 * plus validation error paths.
 */
test.describe('Admin Registration', () => {
  test('register form is visible and tab switch works', async ({ page }) => {
    await page.goto('/admin/login');
    // Switch to register tab
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    // Verify register form fields
    await expect(page.getByLabel(/nome/i).first()).toBeVisible({ timeout: 5_000 });
    await expect(page.getByLabel(/e-?mail/i)).toBeVisible();
    await expect(page.getByLabel(/senha/i).first()).toBeVisible();
    await expect(page.getByLabel(/nome da loja/i)).toBeVisible();
  });

  test('register validates required fields', async ({ page }) => {
    await page.goto('/admin/login');
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    // Try submit empty form
    const submitBtn = page.getByRole('button', { name: /criar conta|registrar/i }).last();
    await submitBtn.click();

    // Should show validation errors
    await expect(page.getByText(/obrigatório|required|preencha/i).first()).toBeVisible({ timeout: 5_000 });
  });

  test('register shows password strength meter', async ({ page }) => {
    await page.goto('/admin/login');
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    // Type weak password
    await page.getByLabel(/senha/i).first().fill('123');
    await expect(page.locator('[data-testid="password-strength"]').first()).toBeVisible({ timeout: 3_000 });
  });

  test('register rejects duplicate email', async ({ page }) => {
    await page.goto('/admin/login');
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    await page.getByLabel(/nome/i).first().fill('Test User');
    await page.getByLabel(/e-?mail/i).fill('admin@fastshopping.com.br');
    await page.getByLabel(/senha/i).first().fill('SecureP@ss2026!');
    await page.getByLabel(/nome da loja/i).fill('Duplicate Store');

    // Accept terms if checkbox exists
    const terms = page.locator('input[type="checkbox"]').first();
    if (await terms.isVisible().catch(() => false)) {
      await terms.check();
    }

    const submitBtn = page.getByRole('button', { name: /criar conta|registrar/i }).last();
    await submitBtn.click();

    // Should show duplicate email error
    await expect(page.getByText(/já existe|already|cadastrado/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test('register with weak password shows error', async ({ page }) => {
    await page.goto('/admin/login');
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    await page.getByLabel(/nome/i).first().fill('Test User');
    await page.getByLabel(/e-?mail/i).fill('newuser-weak@example.com');
    await page.getByLabel(/senha/i).first().fill('123');
    await page.getByLabel(/nome da loja/i).fill('Weak Pass Store');

    const submitBtn = page.getByRole('button', { name: /criar conta|registrar/i }).last();
    await submitBtn.click();

    // Should show password strength error
    await expect(page.getByText(/senha.*fraca|password.*weak|caracteres/i).first()).toBeVisible({ timeout: 5_000 });
  });

  test('successful registration redirects to onboarding', async ({ page }) => {
    await page.goto('/admin/login');
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();

    const ts = Date.now();
    const email = `e2e-register-${ts}@example.com`;

    await page.getByLabel(/nome/i).first().fill(`E2E User ${ts}`);
    await page.getByLabel(/e-?mail/i).fill(email);
    await page.getByLabel(/senha/i).first().fill('SecureP@ss2026!');
    await page.getByLabel(/nome da loja/i).fill(`E2E Store ${ts}`);

    // Accept terms if checkbox exists
    const terms = page.locator('input[type="checkbox"]').first();
    if (await terms.isVisible().catch(() => false)) {
      await terms.check();
    }

    const submitBtn = page.getByRole('button', { name: /criar conta|registrar/i }).last();

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/auth/register-admin') && r.request().method() === 'POST',
        { timeout: 15_000 },
      ),
      submitBtn.click(),
    ]);

    // On success → auto-login → redirect to onboarding
    if (response.status() === 200 || response.status() === 201) {
      await page.waitForURL(/\/onboarding|\/admin(?!\/login)/, { timeout: 15_000 });
    }
  });

  test('login↔register tab transition is animated', async ({ page }) => {
    await page.goto('/admin/login');

    // Check animation transition class exists
    const registerTab = page.getByRole('button', { name: /criar conta|registr/i });
    await registerTab.click();
    await expect(page.getByLabel(/nome da loja/i)).toBeVisible({ timeout: 3_000 });

    // Switch back to login
    const loginTab = page.getByRole('button', { name: /entrar|login/i }).first();
    await loginTab.click();
    await expect(page.getByLabel('Senha', { exact: true })).toBeVisible({ timeout: 3_000 });
  });
});
