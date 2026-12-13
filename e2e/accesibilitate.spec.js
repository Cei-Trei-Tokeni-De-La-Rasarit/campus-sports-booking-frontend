// Accesibilitate (KAN-155): închiderea meniului de pe telefon, focusul pe
// primul câmp greșit și legătura dintre câmp și mesajul lui de eroare.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

/**
 * Verifică faptul că `aria-describedby` al câmpului arată spre un mesaj
 * de eroare vizibil.
 * @param {import('@playwright/test').Locator} field
 * @param {import('@playwright/test').Page} page
 */
async function expectDescribedByError(field, page) {
  const errorId = await field.getAttribute('aria-describedby');
  expect(errorId).toBeTruthy();
  const error = page.locator(`[id="${errorId}"]`);
  await expect(error).toBeVisible();
  await expect(error).toHaveClass(/field-error/);
  await expect(error).not.toBeEmpty();
}

test.describe('meniul de pe telefon', () => {
  test.use({viewport: {width: 375, height: 812}});

  test('Escape închide meniul și focusul revine pe „Meniu”', async ({page}) => {
    await logIn(page, ACCOUNTS.client);
    const menuButton = page.getByRole('button', {name: 'Meniu'});

    // Cu meniul închis, Escape nu face nimic.
    await page.keyboard.press('Escape');
    await expect(menuButton).not.toBeFocused();

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await page
      .getByRole('navigation')
      .getByRole('link', {name: 'Catalog', exact: true})
      .focus();
    await page.keyboard.press('Escape');

    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
  });

  test('un click în afara barei închide meniul', async ({page}) => {
    await logIn(page, ACCOUNTS.client);
    const menuButton = page.getByRole('button', {name: 'Meniu'});

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    // Jos, în marginea paginii, departe de bara de sus și de meniul deschis.
    await page.mouse.click(4, 800);

    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  });

  test('butoanele din bara de sus au cel puțin 44 x 44 px', async ({page}) => {
    await logIn(page, ACCOUNTS.client);
    // Pe telefon, „Ieșire” stă în meniu (KAN-160): se verifică după deschidere.
    const menuButton = page.getByRole('button', {name: 'Meniu'});
    const bell = page.getByRole('link', {name: /^Notificări/});
    await menuButton.click();
    const targets = [
      menuButton,
      bell,
      page.getByRole('button', {name: 'Ieșire'}),
    ];
    for (const target of targets) {
      const box = await target.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test('după o trimitere greșită, focusul ajunge pe primul câmp greșit', async ({
  page,
}) => {
  await page.goto('/autentificare');
  const email = page.getByLabel('E-mail instituțional');
  const password = page.getByLabel('Parolă');
  const submit = page.getByRole('button', {name: 'Autentificare', exact: true});

  // Nu se focusează nimic la prima afișare.
  await expect(email).not.toBeFocused();

  await submit.click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expectDescribedByError(email, page);

  // Cu e-mailul corect, primul câmp greșit e parola.
  await email.fill(ACCOUNTS.client);
  await submit.click();
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute('aria-invalid', 'true');
  await expectDescribedByError(password, page);
  await expect(email).not.toHaveAttribute('aria-describedby');
});
