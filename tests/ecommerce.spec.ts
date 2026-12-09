import { expect, test } from '@playwright/test';

const CART_STORAGE_KEY = 'chava-afe-hats-cart-v1';
const LANG_STORAGE_KEY = 'chava-afe-hats-lang-v1';

test.describe('CHAVA HATS × AFE HATS — Bilingual E-Commerce Home', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(
      ({ cartKey, langKey }) => {
        window.localStorage.removeItem(cartKey);
        window.localStorage.removeItem(langKey);
      },
      { cartKey: CART_STORAGE_KEY, langKey: LANG_STORAGE_KEY }
    );
    await page.reload();
  });

  test('renders Home in English by default, switches cleanly to Spanish, with zero console errors or overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await expect(page.getByRole('heading', { level: 1 })).toContainText('ONE FAMILY.');
    await expect(page.locator('#productos')).toBeVisible();
    await expect(page.locator('#colecciones')).toBeVisible();
    await expect(page.locator('#historia')).toBeVisible();
    await expect(page.locator('#detalles')).toBeVisible();
    await expect(page.locator('#lifestyle')).toBeVisible();
    await expect(page.locator('#comunidad')).toBeVisible();
    await expect(page.locator('#newsletter')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();

    // Track Order must not appear anywhere
    await expect(page.getByRole('link', { name: /Track.*Order/i })).toHaveCount(0);

    // Switch to Spanish via header toggle and verify persistence across reload
    await page.getByRole('group', { name: /Switch language/i }).getByRole('button', { name: 'ES' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('UNA FAMILIA.');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('UNA FAMILIA.');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('cart open, empty state, add items, persist, and proceed to checkout', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /Shopping bag/i }).click();
    const cartDialog = page.getByRole('dialog', { name: 'Shopping bag' });
    await expect(cartDialog).toBeVisible();
    await expect(cartDialog.getByText('YOUR BAG IS EMPTY.')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(cartDialog).toBeHidden();

    const addButtons = page.locator('#productos').getByRole('button', { name: 'ADD TO BAG' });
    await addButtons.nth(0).click();
    await addButtons.nth(0).click();
    await addButtons.nth(1).click();

    await expect(
      page.getByRole('button', { name: /Shopping bag, 3 items/i })
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('button', { name: /Shopping bag, 3 items/i })
    ).toBeVisible();

    await page.getByRole('button', { name: /Shopping bag, 3 items/i }).click();
    await cartDialog.getByRole('button', { name: 'PROCEED TO CHECKOUT' }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SECURE CHECKOUT.');

    await page.goto('/');
    await page.getByRole('button', { name: /Shopping bag, 3 items/i }).click();
    await cartDialog.getByRole('button', { name: 'Clear bag' }).click();
    await expect(cartDialog.getByText('YOUR BAG IS EMPTY.')).toBeVisible();
  });

  test('handles corrupt or invalid LocalStorage cart data gracefully', async ({ page }) => {
    await page.evaluate((key) => {
      window.localStorage.setItem(key, '{not-valid-json');
    }, CART_STORAGE_KEY);
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Shopping bag, 0 items/i })
    ).toBeVisible();

    await page.evaluate((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify([
          { productId: 'non-existent', quantity: 2 },
          { productId: 'chava-001', quantity: -5 },
        ])
      );
    }, CART_STORAGE_KEY);
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Shopping bag, 0 items/i })
    ).toBeVisible();
  });

  test('search dialog filters and opens Quick View', async ({ page }) => {
    await page.getByRole('button', { name: 'Search products' }).click();
    const searchDialog = page.getByRole('dialog', { name: 'Product search' });
    await expect(searchDialog).toBeVisible();

    const input = searchDialog.getByPlaceholder('Search caps, brands, or collections...');
    await input.fill('nonexistent-cap-xyz');
    await expect(searchDialog.getByText('NO RESULTS FOUND.')).toBeVisible();
    await searchDialog.getByRole('button', { name: 'CLEAR SEARCH', exact: true }).click();

    await input.fill('chava');
    await searchDialog.locator('ul button').first().click();
    await expect(searchDialog).toBeHidden();

    const quickView = page.getByRole('dialog', { name: /QUICK VIEW/i });
    await expect(quickView).toBeVisible();
    await quickView.getByRole('button', { name: 'ADD TO BAG' }).click();
    await quickView.getByRole('button', { name: 'VIEW YOUR BAG' }).click();
    await expect(page.getByRole('dialog', { name: 'Shopping bag' })).toBeVisible();
  });
});
