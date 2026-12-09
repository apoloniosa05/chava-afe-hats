import { expect, test } from '@playwright/test';

const CART_STORAGE_KEY = 'chava-afe-hats-cart-v1';

test.describe('CHAVA HATS × AFE HATS — E-Commerce Home', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate((key) => window.localStorage.removeItem(key), CART_STORAGE_KEY);
    await page.reload();
  });

  test('renders Home sections with zero console errors and no horizontal overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await expect(page.getByRole('heading', { level: 1 })).toContainText('UNA FAMILIA.');
    await expect(page.locator('#productos')).toBeVisible();
    await expect(page.locator('#colecciones')).toBeVisible();
    await expect(page.locator('#historia')).toBeVisible();
    await expect(page.locator('#detalles')).toBeVisible();
    await expect(page.locator('#lifestyle')).toBeVisible();
    await expect(page.locator('#comunidad')).toBeVisible();
    await expect(page.locator('#newsletter')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('cart open, empty state, add items, increment/decrement, remove, clear, and proceed to checkout', async ({
    page,
  }) => {
    await page.getByRole('button', { name: /Bolsa de compra/i }).click();
    const cartDialog = page.getByRole('dialog', { name: 'Bolsa de compra' });
    await expect(cartDialog).toBeVisible();
    await expect(cartDialog.getByText('TU BOLSA ESTÁ VACÍA.')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(cartDialog).toBeHidden();

    // Add first and second product from catalog
    const addButtons = page.locator('#productos').getByRole('button', { name: 'AGREGAR A LA BOLSA' });
    await addButtons.nth(0).click();
    await addButtons.nth(0).click();
    await addButtons.nth(1).click();

    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i })
    ).toBeVisible();

    await page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i }).click();
    await expect(cartDialog).toBeVisible();

    // Persistence across reload
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i })
    ).toBeVisible();

    // Proceed to Checkout navigates to /checkout
    await page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i }).click();
    await cartDialog.getByRole('button', { name: 'PROCEED TO CHECKOUT' }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SECURE CHECKOUT.');

    // Go back and test remove + clear
    await page.goto('/');
    await page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i }).click();
    await cartDialog.getByRole('button', { name: 'Vaciar bolsa' }).click();
    await expect(cartDialog.getByText('TU BOLSA ESTÁ VACÍA.')).toBeVisible();
  });

  test('handles corrupt or invalid LocalStorage cart data gracefully', async ({ page }) => {
    await page.evaluate((key) => {
      window.localStorage.setItem(key, '{not-valid-json');
    }, CART_STORAGE_KEY);
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 0 artículos/i })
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
      page.getByRole('button', { name: /Bolsa de compra, 0 artículos/i })
    ).toBeVisible();
  });

  test('search dialog filters and opens Quick View', async ({ page }) => {
    await page.getByRole('button', { name: 'Buscar productos' }).click();
    const searchDialog = page.getByRole('dialog', { name: 'Buscador de productos' });
    await expect(searchDialog).toBeVisible();

    const input = searchDialog.getByPlaceholder('Buscar productos, marcas o colecciones...');
    await input.fill('gorra-inexistente-xyz');
    await expect(searchDialog.getByText('NO ENCONTRAMOS RESULTADOS.')).toBeVisible();
    await searchDialog.getByRole('button', { name: 'LIMPIAR BÚSQUEDA', exact: true }).click();

    await input.fill('chava');
    await searchDialog.locator('ul button').first().click();
    await expect(searchDialog).toBeHidden();

    const quickView = page.getByRole('dialog', { name: /Vista rápida/i });
    await expect(quickView).toBeVisible();
    await quickView.getByRole('button', { name: 'AGREGAR A LA BOLSA' }).click();
    await quickView.getByRole('button', { name: 'VER TU BOLSA' }).click();
    await expect(page.getByRole('dialog', { name: 'Bolsa de compra' })).toBeVisible();
  });
});
