// Bara de sus pe telefon (KAN-141): la 375 px, linkurile stau în butonul
// „Meniu” (împreună cu „Ieșire”), iar nicio pagină nu se derulează în lateral.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

const CLIENT_PAGES = [
  '/catalog',
  '/facilitati/1/calendar',
  '/rezervari',
  '/feedback-aplicatie',
  '/notificari',
];
const MANAGER_PAGES = [
  ...CLIENT_PAGES,
  '/facilitati',
  '/facilitati/1/regulament',
  '/facilitati/1/mentenanta',
  '/feedback-primit',
];
const PAGES = {
  client: CLIENT_PAGES,
  manager: MANAGER_PAGES,
  administrator: [...MANAGER_PAGES, '/utilizatori'],
};

test.use({viewport: {width: 375, height: 812}});

/**
 * Verifică faptul că pagina nu e mai lată decât ecranul.
 * @param {import('@playwright/test').Page} page
 */
async function expectFitsScreen(page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow, `lățimea paginii ${page.url()}`).toBe(0);
}

for (const [role, paths] of Object.entries(PAGES)) {
  test(`${role}: nicio pagină nu se derulează în lateral`, async ({page}) => {
    await logIn(page, ACCOUNTS[role]);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', {level: 1})).toBeVisible();
      await expect(page.getByText(/^Se încarcă/)).toHaveCount(0);
      await expectFitsScreen(page);
      await expect(
        page.getByRole('link', {name: /^Notificări/}),
      ).toBeInViewport({ratio: 1});
      // „Ieșire” stă în meniu, nu în bară.
      await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(0);
    }
  });
}

test('administratorul deschide orice pagină din butonul „Meniu”', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.administrator);
  const menuButton = page.getByRole('button', {name: 'Meniu'});
  const links = {
    Catalog: /\/catalog$/,
    'Rezervările mele': /\/rezervari$/,
    Facilități: /\/facilitati$/,
    'Feedback primit': /\/feedback-primit$/,
    Utilizatori: /\/utilizatori$/,
    'Părerea ta': /\/feedback-aplicatie$/,
  };

  for (const [name, url] of Object.entries(links)) {
    const link = page
      .getByRole('navigation')
      .getByRole('link', {name, exact: true});
    await expect(link).toHaveCount(0);
    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await expectFitsScreen(page);
    await link.click();
    await expect(page).toHaveURL(url);
    // După alegerea unei pagini, meniul se închide singur.
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
  }
});
