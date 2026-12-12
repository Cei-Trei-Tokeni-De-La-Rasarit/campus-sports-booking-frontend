// Varianta online (KAN-150): nimic din aplicație nu se vede fără parola de
// acces; cu ea, fluxul principal merge ca local.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  DEMO_PASSWORD,
  E2E_ACCESS_PASSWORD,
  ONLINE_URL,
} from './helpers.js';

/**
 * Trimite parola în pagina de acces.
 * @param {import('@playwright/test').Page} page
 * @param {string} password
 */
async function enterAccessPassword(page, password) {
  await page.getByLabel('Parola de acces').fill(password);
  await page.getByRole('button', {name: 'Intră'}).click();
}

test('fără parola de acces, se vede doar pagina de acces', async ({page}) => {
  await page.goto(`${ONLINE_URL}/catalog`);

  await expect(page).toHaveURL(`${ONLINE_URL}/acces`);
  await expect(page.getByLabel('Parola de acces')).toBeVisible();
  // Stilul paginii trece de CSP (amprenta lui e corectă): butonul e albastru.
  await expect(page.getByRole('button', {name: 'Intră'})).toHaveCSS(
    'background-color',
    'rgb(31, 58, 104)',
  );
  await expect(page.getByText('Catalog facilități')).toHaveCount(0);

  const api = await page.request.get(`${ONLINE_URL}/api/facilitati`);
  expect(api.status()).toBe(401);

  await enterAccessPassword(page, 'parola-gresita');
  await expect(page.getByRole('alert')).toHaveText(
    'Parola de acces nu este corectă.',
  );
  await page.goto(`${ONLINE_URL}/rezervari`);
  await expect(page).toHaveURL(`${ONLINE_URL}/acces`);
});

test('cu parola de acces, aplicația merge pe aceeași adresă', async ({
  page,
}) => {
  await page.goto(`${ONLINE_URL}/`);
  await enterAccessPassword(page, E2E_ACCESS_PASSWORD);

  // Catalogul vine din API-ul de pe același site (/api).
  await expect(page).toHaveURL(`${ONLINE_URL}/catalog`);
  await expect(page.getByText('Sala de tenis Nr. 3')).toBeVisible();

  // Autentificarea merge prin /api, cu poarta trecută.
  await page.goto(`${ONLINE_URL}/autentificare`);
  await page.getByLabel('E-mail instituțional').fill(ACCOUNTS.client);
  await page.getByLabel('Parolă').fill(DEMO_PASSWORD);
  await page.getByRole('button', {name: 'Autentificare', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Ieșire'})).toBeVisible();

  // O pagină React se deschide și la reîncărcare.
  await page.goto(`${ONLINE_URL}/rezervari`);
  await expect(
    page.getByRole('heading', {name: 'Rezervările mele'}),
  ).toBeVisible();

  // Cookie-ul de acces nu e accesibil din JavaScript.
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    'campus-acces',
  );
});
