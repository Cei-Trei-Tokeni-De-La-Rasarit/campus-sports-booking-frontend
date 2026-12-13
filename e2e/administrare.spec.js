// Paginile de administrare (KAN-159): dezactivarea în locul ștergerii și
// paginile „Utilizatori” și „Mentenanță” pe telefon.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, isoDateIn, logIn} from './helpers.js';

// Sala nu are rezervări în datele de demo; testul o lasă activă la final.
const FACILITY = 'Sală fitness';
const PHONE = {width: 375, height: 800};

/**
 * Ziua așa cum apare sub titlu, de exemplu „Luni, 14 decembrie”.
 * @param {string} isoDate
 * @return {string}
 */
function dayTitle(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const weekday = date.toLocaleDateString('ro-RO', {weekday: 'long'});
  const dayMonth = date.toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'long',
  });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dayMonth}`;
}

/**
 * Cardul sălii din pagina „Facilități”.
 * @param {import('@playwright/test').Page} page
 * @return {import('@playwright/test').Locator}
 */
function facilityCard(page) {
  return page.getByRole('article').filter({hasText: FACILITY});
}

/**
 * Deschide formularul de editare al sălii, ca administrator.
 * @param {import('@playwright/test').Page} page
 */
async function openEditForm(page) {
  await page.getByRole('link', {name: 'Facilități'}).click();
  await facilityCard(page).getByRole('button', {name: 'Editează'}).click();
  await expect(
    page.getByRole('heading', {name: 'Editează facilitatea'}),
  ).toBeVisible();
}

/**
 * Cu cât e pagina mai lată decât ecranul (0 = nu se derulează lateral).
 * @param {import('@playwright/test').Page} page
 * @return {Promise<number>}
 */
function horizontalOverflow(page) {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

test('„Renunță” nu schimbă nimic, iar „Dezactivează în loc” pune sala pe inactivă', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.administrator);
  await openEditForm(page);
  await expect(facilityCard(page)).toContainText('Activă');

  await page.getByRole('button', {name: 'Șterge sala'}).click();
  const confirmation = page.getByRole('group', {name: 'Confirmare ștergere'});
  await expect(confirmation).toContainText(`Sigur ștergi sala „${FACILITY}”?`);

  // „Renunță” închide confirmarea; sala și formularul rămân neatinse.
  await confirmation.getByRole('button', {name: 'Renunță'}).click();
  await expect(confirmation).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Șterge sala'})).toBeVisible();
  await expect(
    page.getByRole('heading', {name: 'Editează facilitatea'}),
  ).toBeVisible();
  await expect(facilityCard(page)).toContainText('Activă');

  await page.getByRole('button', {name: 'Șterge sala'}).click();
  await confirmation.getByRole('button', {name: 'Dezactivează în loc'}).click();
  await expect(
    page.getByText(`Facilitatea „${FACILITY}” a fost dezactivată.`),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {name: 'Editează facilitatea'}),
  ).toHaveCount(0);
  await expect(facilityCard(page)).toContainText('Inactivă');

  // Punem sala înapoi pe „Activă”, ca celelalte teste să-și găsească datele.
  await facilityCard(page).getByRole('button', {name: 'Editează'}).click();
  await page.locator('select[name="status"]').selectOption('activa');
  await page.getByRole('button', {name: 'Salvează'}).click();
  await expect(
    page.getByText(`Facilitatea „${FACILITY}” a fost modificată.`),
  ).toBeVisible();
  await expect(facilityCard(page)).toContainText('Activă');
});

test('pe telefon, utilizatorii sunt carduri fără derulare laterală', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await logIn(page, ACCOUNTS.administrator);
  await page.goto('/utilizatori');
  await expect(
    page.getByRole('heading', {name: 'Utilizatori și roluri'}),
  ).toBeVisible();

  // Rolul și butonul se văd în cardul managerului, în ecranul de 375 px.
  const card = page.locator('tr').filter({hasText: ACCOUNTS.manager});
  await expect(card).toBeVisible();
  await expect(card.locator('.role-badge')).toHaveText('Manager');
  const button = card.getByRole('button', {name: 'Schimbă rolul'});
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeInViewport();
  const box = await button.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(
    await page
      .locator('.users-table-wrapper')
      .evaluate((wrapper) => wrapper.scrollWidth - wrapper.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test('pe telefon, mentenanța se deschide pe vederea pe zi', async ({page}) => {
  await page.setViewportSize(PHONE);
  await logIn(page, ACCOUNTS.manager);
  await page.goto('/facilitati/2/mentenanta');
  await expect(
    page.getByRole('heading', {
      name: 'Blochează un interval pentru mentenanță',
    }),
  ).toBeVisible();
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);

  const view = page.getByRole('group', {name: 'Vedere'});
  await expect(
    view.getByRole('button', {name: 'Zi', exact: true}),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByText(dayTitle(isoDateIn(0)), {exact: true}),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {name: 'Ziua următoare →'}),
  ).toBeVisible();
  await expect(page.getByRole('button', {name: /Săptămâna/})).toHaveCount(0);
  // O singură zi: coloana orelor și coloana zilei.
  expect(await page.getByRole('columnheader').count()).toBeLessThanOrEqual(2);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  // Se poate trece pe „Săptămână” și înapoi.
  await view.getByRole('button', {name: 'Săptămână', exact: true}).click();
  await expect(
    page.getByRole('button', {name: 'Săptămâna următoare →'}),
  ).toBeVisible();
});
