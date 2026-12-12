// Notificările pe email (KAN-65): utilizatorul pornește și oprește
// preferința din pagina „Notificări”, iar alegerea se păstrează pe server.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

const OPTION = 'Primește notificările și pe email';

/**
 * Deschide pagina „Notificări” ca utilizatorul dat.
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 * @return {Promise<import('@playwright/test').Locator>} bifa
 */
async function openNotifications(page, email) {
  await logIn(page, email);
  await page.goto('/notificari');
  await expect(page.getByRole('heading', {name: 'Notificări'})).toBeVisible();
  return page.getByRole('checkbox', {name: OPTION});
}

test('utilizatorul pornește și oprește notificările pe email', async ({
  page,
}) => {
  const option = await openNotifications(page, ACCOUNTS.otherClient);
  // Conturile de demo pornesc cu notificările pe email oprite.
  await expect(option).not.toBeChecked();

  // Bifa arată doar ce a salvat serverul, deci se schimbă după răspuns.
  await option.click();
  await expect(page.getByRole('status')).toHaveText(
    `Notificările vor ajunge și la ${ACCOUNTS.otherClient}.`,
  );
  await expect(option).toBeChecked();
  await page.reload();
  await expect(option).toBeChecked();

  await option.click();
  await expect(page.getByRole('status')).toHaveText(
    'Nu mai primești notificările pe email.',
  );
  await expect(option).not.toBeChecked();
  await page.reload();
  await expect(option).not.toBeChecked();
});

test('o eroare la salvare lasă bifa neschimbată și afișează mesajul', async ({
  page,
}) => {
  const option = await openNotifications(page, ACCOUNTS.manager);
  await expect(option).not.toBeChecked();

  await page.route('**/utilizatori/eu', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({mesaj: 'Eroare de test.'}),
        })
      : route.continue(),
  );
  await option.click();

  await expect(page.getByRole('alert')).toHaveText('Eroare de test.');
  await expect(option).not.toBeChecked();
  await expect(option).toBeEnabled();

  // Pe server, preferința a rămas oprită.
  await page.unroute('**/utilizatori/eu');
  await page.reload();
  await expect(option).not.toBeChecked();
});
