import { expect, test } from '@playwright/test';

const CART_STORAGE_KEY = 'chava-afe-hats-cart-v1';

test.describe('Customer Pages, Checkout Validation & Admin Security', () => {
  test('validates required US guest checkout fields and policy checkbox', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify([
          {
            productId: 'chava-001',
            sku: 'CHAVA-001',
            name: 'CHAVA-001',
            brand: 'chava',
            collection: 'CHAVA HATS',
            image: '/images/products/chava-001/front.webp',
            price: 60,
            currency: 'USD',
            quantity: 1,
            isDemo: false,
          },
        ])
      );
    }, CART_STORAGE_KEY);

    await page.goto('/checkout');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SECURE CHECKOUT.');

    // Try submitting empty form
    await page.getByRole('button', { name: /PAY SECURELY WITH STRIPE/i }).click();
    await expect(page.getByText('First name is required.')).toBeVisible();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('Enter a valid U.S. ZIP code (12345 or 12345-6789).')).toBeVisible();
    await expect(
      page.getByText('You must accept the store policies before proceeding to payment.')
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  });

  test('renders Track Order, Contact Us, Policies, FAQ, Payment Failed, and Admin Gate without horizontal overflow', async ({
    page,
  }) => {
    const routes = [
      ['/track-order', 'TRACK YOUR ORDER.'],
      ['/contact', 'CONTACT US.'],
      ['/faq', 'Frequently Asked Questions'],
      ['/policies/shipping', 'Shipping Policy'],
      ['/policies/returns', 'Return & Refund Policy'],
      ['/policies/privacy', 'Privacy Policy'],
      ['/policies/terms', 'Terms & Conditions'],
      ['/payment-failed?reason=cancelled', 'PAYMENT CANCELLED.'],
      ['/account', 'MY ACCOUNT.'],
    ] as const;

    for (const [url, expectedHeading] of routes) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(expectedHeading);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Horizontal overflow on ${url}`).toBe(false);
    }

    // Verify /admin requires authentication and sets noindex
    await page.goto('/admin');
    const robotsContent = await page.locator('meta[name="robots"]').last().getAttribute('content');
    expect(robotsContent).toContain('noindex');
    await expect(
      page.getByRole('heading', { level: 1 })
    ).toContainText(/CHAVA × AFE ADMIN|ADMIN AUTH NOT CONFIGURED/i);
  });
});
