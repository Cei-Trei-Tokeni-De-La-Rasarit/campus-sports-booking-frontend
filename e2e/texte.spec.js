// Textele și mesajele din interfață (KAN-160): motivul trimiterii la
// autentificare, pagina de acces interzis, titlul de login și „Ieșire” din
// meniul de pe telefon.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, DEMO_PASSWORD, logIn} from './helpers.js';

test('un link de rezervare trimite la autentificare, cu motivul, și înapoi', async ({
  page,
}) => {
  await page.goto('/facilitati/1/rezervare/1');

  await expect(page).toHaveURL(/\/autentificare$/);
  await expect(page.getByRole('status')).toHaveText(
    'Autentifică-te ca să rezervi intervalul.',
  );
  await page.getByLabel('E-mail instituțional').fill(ACCOUNTS.client);
  await page.getByLabel('Parolă').fill(DEMO_PASSWORD);
  await page.getByRole('button', {name: 'Autentificare', exact: true}).click();

  await expect(page).toHaveURL(/\/facilitati\/1\/rezervare\/1$/);
});

test('autentificarea deschisă direct nu arată niciun motiv', async ({page}) => {
  await page.goto('/autentificare');

  await expect(
    page.getByRole('heading', {name: 'Intră în contul tău USV'}),
  ).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('clientul vede ce rol cere pagina „Utilizatori”', async ({page}) => {
  await logIn(page, ACCOUNTS.client);
  await page.goto('/utilizatori');

  await expect(
    page.getByText(
      'Nu ai acces la această pagină. Pagina este doar pentru administratori.',
    ),
  ).toBeVisible();
  await page.getByRole('link', {name: 'Înapoi la catalog'}).click();
  await expect(page).toHaveURL(/\/catalog$/);
});

test.describe('pe telefon', () => {
  test.use({viewport: {width: 375, height: 812}});

  test('„Ieșire” stă în meniul deschis și scoate din cont', async ({page}) => {
    await logIn(page, ACCOUNTS.client);
    await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(0);
    await page.getByRole('button', {name: 'Meniu'}).click();
    await expect(page.getByRole('button', {name: 'Ieșire'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(1);

    await page.getByRole('button', {name: 'Ieșire'}).click();

    await expect(page).toHaveURL(/\/catalog$/);
    await expect(
      page.getByRole('link', {name: 'Autentificare', exact: true}),
    ).toBeVisible();
  });
});
