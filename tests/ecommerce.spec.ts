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

  test('cart open, empty state, add CHAVA-001 & AFE-001, increment/decrement, remove, clear, and persist', async ({
    page,
  }) => {
    // Open empty cart from header
    await page.getByRole('button', { name: /Bolsa de compra/i }).click();
    const cartDialog = page.getByRole('dialog', { name: 'Bolsa de compra' });
    await expect(cartDialog).toBeVisible();
    await expect(cartDialog.getByText('TU BOLSA ESTÁ VACÍA.')).toBeVisible();

    // Close via Escape
    await page.keyboard.press('Escape');
    await expect(cartDialog).toBeHidden();

    // Add CHAVA-001 twice and AFE-001 once from product cards
    const addButtons = page.locator('#productos').getByRole('button', { name: 'AGREGAR A LA BOLSA' });
    await addButtons.nth(0).click();
    await addButtons.nth(0).click();
    await addButtons.nth(1).click();

    // Header badge reflects 3 items
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i })
    ).toBeVisible();

    // Open cart and verify items + unconfirmed subtotal notice
    await page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i }).click();
    await expect(cartDialog).toBeVisible();
    await expect(cartDialog.getByText('CHAVA-001')).toBeVisible();
    await expect(cartDialog.getByText('AFE-001')).toBeVisible();
    await expect(cartDialog.getByText('Pendiente de confirmación', { exact: true })).toBeVisible();

    // Increment AFE-001 and decrement CHAVA-001
    await cartDialog.getByRole('button', { name: 'Aumentar cantidad de AFE-001' }).click();
    await cartDialog.getByRole('button', { name: 'Reducir cantidad de CHAVA-001' }).click();

    // Persistence across reload
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i })
    ).toBeVisible();

    // Open cart, verify checkout demo notice, remove one, then clear cart
    await page.getByRole('button', { name: /Bolsa de compra, 3 artículos/i }).click();
    await cartDialog.getByRole('button', { name: 'FINALIZAR COMPRA' }).click();
    await expect(
      cartDialog.getByText(/checkout oficial se habilitará cuando se confirmen/i)
    ).toBeVisible();

    await cartDialog.getByRole('button', { name: 'Eliminar AFE-001 de la bolsa' }).click();
    await expect(cartDialog.getByText('AFE-001')).toBeHidden();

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
          { productId: 'afe-001', quantity: 1.5 },
        ])
      );
    }, CART_STORAGE_KEY);
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 0 artículos/i })
    ).toBeVisible();
  });

  test('search dialog filters with accents/case insensitivity, empty state, and opens Quick View', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Buscar productos' }).click();
    const searchDialog = page.getByRole('dialog', { name: 'Buscador de productos' });
    await expect(searchDialog).toBeVisible();

    const input = searchDialog.getByPlaceholder('Buscar productos, marcas o colecciones...');
    await input.fill('  áFe  ');
    await expect(searchDialog.getByText('AFE-001')).toBeVisible();

    // No results state
    await input.fill('gorra-inexistente-xyz');
    await expect(searchDialog.getByText('NO ENCONTRAMOS RESULTADOS.')).toBeVisible();
    await searchDialog.getByRole('button', { name: 'LIMPIAR BÚSQUEDA', exact: true }).click();

    // Select CHAVA-001 -> closes SearchDialog and opens ProductQuickView
    await searchDialog.getByRole('button', { name: /CHAVA-001/i }).first().click();
    await expect(searchDialog).toBeHidden();

    const quickView = page.getByRole('dialog', { name: 'Vista rápida de CHAVA-001' });
    await expect(quickView).toBeVisible();

    // Increase quantity to 2 and add to cart from Quick View
    await quickView.getByRole('button', { name: 'Aumentar cantidad de CHAVA-001' }).click();
    await quickView.getByRole('button', { name: 'AGREGAR A LA BOLSA' }).click();
    await expect(
      page.getByRole('button', { name: /Bolsa de compra, 2 artículos/i })
    ).toBeVisible();

    // Transition smoothly to CartDrawer without overlapping modals
    await quickView.getByRole('button', { name: 'VER TU BOLSA' }).click();
    await expect(quickView).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Bolsa de compra' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Bolsa de compra' })).toBeHidden();
  });
});
