// Feedback despre aplicație (KAN-148): utilizatorul trimite și modifică
// părerea; administratorul o vede, anonimă, în „Feedback primit”.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

// Părerea din seed.sql (a lui Mihai Ionescu).
const SEED_COMMENT = 'Rezervarea merge repede de pe telefon.';

/**
 * Deschide pagina „Părerea ta despre aplicație” din meniu.
 * @param {import('@playwright/test').Page} page
 */
async function openAppFeedback(page) {
  await page.getByRole('link', {name: 'Părerea ta'}).click();
  await expect(
    page.getByRole('heading', {name: 'Părerea ta despre aplicație'}),
  ).toBeVisible();
}

/**
 * Secțiunea „Despre aplicație” din pagina „Feedback primit”.
 * @param {import('@playwright/test').Page} page
 * @return {import('@playwright/test').Locator}
 */
function appSection(page) {
  return page.getByRole('region', {name: 'Despre aplicație'});
}

test('studentul trimite părerea, apoi o modifică', async ({page}) => {
  await logIn(page, ACCOUNTS.client);
  await openAppFeedback(page);

  // Fără notă, formularul nu se trimite.
  await page.getByRole('button', {name: 'Trimite părerea'}).click();
  await expect(page.getByText('Alege o notă de la 1 la 5.')).toBeVisible();

  await page.getByRole('radio', {name: '2'}).check();
  await page
    .getByLabel('Comentariu (opțional)')
    .fill('Calendarul se încarcă greu.');
  await page.getByRole('button', {name: 'Trimite părerea'}).click();
  await expect(
    page.getByText('Părerea ta a fost trimisă. Mulțumim!'),
  ).toBeVisible();

  // La o nouă vizită, formularul pornește cu părerea salvată.
  await page.reload();
  await expect(page.getByRole('radio', {name: '2'})).toBeChecked();
  await expect(page.getByLabel('Comentariu (opțional)')).toHaveValue(
    'Calendarul se încarcă greu.',
  );

  await page.getByRole('radio', {name: '5'}).check();
  await page
    .getByLabel('Comentariu (opțional)')
    .fill('Acum merge foarte bine.');
  await page.getByRole('button', {name: 'Salvează părerea'}).click();
  await expect(
    page.getByText('Părerea ta a fost actualizată. Mulțumim!'),
  ).toBeVisible();

  // Administratorul vede o singură părere a studentului, cea nouă, fără nume.
  await page.getByRole('button', {name: 'Ieșire'}).click();
  await logIn(page, ACCOUNTS.administrator);
  await page.getByRole('link', {name: 'Feedback primit'}).click();
  const section = appSection(page);
  await expect(section).toContainText('Acum merge foarte bine.');
  await expect(section).not.toContainText('Calendarul se încarcă greu.');
  await expect(section).not.toContainText('Ana Popescu');
});

test('administratorul vede părerile despre aplicație, anonime', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.administrator);
  await page.getByRole('link', {name: 'Feedback primit'}).click();

  const section = appSection(page);
  await expect(section.getByRole('heading', {level: 2})).toHaveText(
    'Despre aplicație',
  );
  await expect(section).toContainText(SEED_COMMENT);
  await expect(section).toContainText('Nota medie:');
  await expect(section).not.toContainText('Mihai Ionescu');
  await expect(section).not.toContainText(ACCOUNTS.otherClient);
});

test('managerul nu vede secțiunea „Despre aplicație”', async ({page}) => {
  await logIn(page, ACCOUNTS.manager);
  await page.getByRole('link', {name: 'Feedback primit'}).click();
  await expect(
    page.getByRole('heading', {name: 'Feedback primit'}),
  ).toBeVisible();
  // Sălile managerului apar, dar părerile despre aplicație nu.
  // Sălile alocate apar, cu recenzii sau pe rândul „Fără recenzii încă” (KAN-159).
  await expect(page.getByRole('main')).toContainText('Sala de tenis Nr. 3');
  await expect(appSection(page)).toHaveCount(0);
  await expect(page.getByText(SEED_COMMENT)).toHaveCount(0);
});

test('vizitatorul nu are link și e trimis la autentificare', async ({page}) => {
  await page.goto('/catalog');
  await expect(page.getByRole('link', {name: 'Părerea ta'})).toHaveCount(0);

  await page.goto('/feedback-aplicatie');
  await expect(page).toHaveURL(/\/autentificare/);
});
