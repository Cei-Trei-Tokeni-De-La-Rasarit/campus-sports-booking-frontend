// Descrierea sălii (KAN-145): editată în pagina „Facilități”, afișată pe
// cardul din catalog și în calendarul sălii.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

const FACILITY = 'Teren baschet';
// Descrierea din seed.sql.
const SEED_DESCRIPTION =
  'Teren de baschet în sală, cu parchet și două panouri reglabile. ' +
  'Potrivit pentru antrenamente și meciuri 5 la 5.';

/**
 * Deschide formularul de editare al sălii din pagina „Facilități”.
 * @param {import('@playwright/test').Page} page
 */
async function openEditForm(page) {
  await page.getByRole('link', {name: 'Facilități'}).click();
  await page
    .getByRole('article')
    .filter({hasText: FACILITY})
    .getByRole('button', {name: 'Editează'})
    .click();
  await expect(
    page.getByRole('heading', {name: 'Editează facilitatea'}),
  ).toBeVisible();
}

/**
 * Salvează descrierea dată în formularul deschis.
 * @param {import('@playwright/test').Page} page
 * @param {string} description
 */
async function saveDescription(page, description) {
  await page.getByLabel('Descriere (opțional)').fill(description);
  await page.getByRole('button', {name: 'Salvează'}).click();
  await expect(
    page.getByText(`Facilitatea „${FACILITY}” a fost modificată.`),
  ).toBeVisible();
}

test('vizitatorul vede descrierea în catalog și în calendar', async ({
  page,
}) => {
  await page.goto('/catalog');
  const card = page.getByRole('article').filter({hasText: FACILITY});
  await expect(card.locator('.catalog-card-description')).toHaveText(
    SEED_DESCRIPTION,
  );

  await card.getByRole('link', {name: 'Vezi calendar'}).click();
  await expect(page.locator('.calendar-description')).toHaveText(
    SEED_DESCRIPTION,
  );
});

test('administratorul schimbă și șterge descrierea sălii', async ({page}) => {
  const description = 'Parchet nou din decembrie.\nMingi la recepție.';
  await logIn(page, ACCOUNTS.administrator);
  await openEditForm(page);
  await expect(page.getByLabel('Descriere (opțional)')).toHaveValue(
    SEED_DESCRIPTION,
  );

  await saveDescription(page, description);

  await page.getByRole('link', {name: 'Catalog'}).click();
  const card = page.getByRole('article').filter({hasText: FACILITY});
  await expect(card).toContainText('Parchet nou din decembrie.');
  await card.getByRole('link', {name: 'Vezi calendar'}).click();
  // Rândurile noi scrise de administrator se păstrează în calendar.
  await expect(page.locator('.calendar-description')).toHaveText(
    'Parchet nou din decembrie.\nMingi la recepție.',
    {useInnerText: true},
  );

  // Doar spații: sala rămâne fără descriere, fără un paragraf gol.
  await openEditForm(page);
  await saveDescription(page, '   ');
  await page.getByRole('link', {name: 'Catalog'}).click();
  await expect(card).toBeVisible();
  await expect(card.locator('.catalog-card-description')).toHaveCount(0);

  // Punem înapoi descrierea din seed.sql, pentru celelalte teste.
  await openEditForm(page);
  await expect(page.getByLabel('Descriere (opțional)')).toHaveValue('');
  await saveDescription(page, SEED_DESCRIPTION);
});
