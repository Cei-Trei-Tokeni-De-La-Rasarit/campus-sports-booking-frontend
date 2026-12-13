// Calendarul pornește de la „acum” (KAN-156): deschiderea pe prima zi cu un
// interval liber, butonul „Azi”, banda cu 7 zile, zilele trecute „Încheiat”
// și „Ocupat” care duce la lista de așteptare.
import {expect, test} from '@playwright/test';

import {isoDateIn, spokenDate} from './helpers.js';

// Teren baschet are program în fiecare zi, cu ultimul interval 18:00 – 20:00.
const BASKETBALL_ID = 4;
// Sala de tenis: în seed.sql, Ana are rezervat mâine 10:00 – 12:00.
const TENNIS_ID = 1;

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
 * Ora dată din ziua de azi, după ceasul calculatorului.
 * @param {number} hours
 * @return {Date}
 */
function todayAt(hours) {
  const date = new Date();
  date.setHours(hours, 0, 0, 0);
  return date;
}

/**
 * Deschide calendarul sălii și așteaptă intervalele.
 * @param {import('@playwright/test').Page} page
 * @param {number} facilityId
 */
async function openCalendar(page, facilityId) {
  await page.goto(`/facilitati/${facilityId}/calendar`);
  await expect(page.getByRole('heading', {level: 1})).toContainText('Calendar');
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);
}

test('seara, calendarul se deschide direct pe ziua următoare', async ({
  page,
}) => {
  // La 23:00 toate intervalele de azi au început.
  await page.clock.setFixedTime(todayAt(23));
  await page.setViewportSize({width: 375, height: 812});
  await openCalendar(page, BASKETBALL_ID);

  const tomorrow = isoDateIn(1);
  await expect(page.getByText(dayTitle(tomorrow))).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: `Rezervă intervalul 8:00 – 10:00 din ${spokenDate(tomorrow)}`,
    }),
  ).toBeVisible();

  // „Azi” duce înapoi la ziua de azi, unde totul e „Încheiat”.
  await page.getByRole('button', {name: 'Azi', exact: true}).click();
  await expect(page.getByText(dayTitle(isoDateIn(0)))).toBeVisible();
  await expect(
    page.getByRole('link', {name: /Rezervă intervalul/}),
  ).toHaveCount(0);
});

test('dimineața, calendarul rămâne pe azi', async ({page}) => {
  await page.clock.setFixedTime(todayAt(6));
  await page.setViewportSize({width: 375, height: 812});
  await openCalendar(page, BASKETBALL_ID);
  await expect(page.getByText(dayTitle(isoDateIn(0)))).toBeVisible();
});

test('banda cu 7 zile alege ziua dintr-o apăsare', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await openCalendar(page, BASKETBALL_ID);

  const days = page.getByRole('group', {name: 'Zilele'}).getByRole('button');
  await expect(days).toHaveCount(7);

  const day = isoDateIn(5);
  const button = page.getByRole('button', {name: spokenDate(day)});
  await button.click();
  await expect(page.getByText(dayTitle(day))).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  // Tabelul are doar coloana orelor și coloana zilei alese (alte suite pot
  // rezerva intervale din ea, deci nu verificăm starea lor).
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  await expect(page.getByRole('columnheader').nth(1)).toContainText(
    dayTitle(day).split(', ')[1],
  );
});

test('pe săptămână, zilele trecute nu rămân celule goale', async ({page}) => {
  // Luni nu există zile trecute în săptămâna curentă.
  test.skip(new Date().getDay() === 1, 'Azi e luni.');
  await page.clock.setFixedTime(todayAt(6));
  await openCalendar(page, BASKETBALL_ID);
  await expect(page.getByRole('table')).toBeVisible();

  // Datele de demo încep de azi, deci ieri nu are intervale: coloana ei
  // are doar celule „Încheiat”.
  const yesterdayColumn = await page.getByRole('columnheader').evaluateAll(
    (headers, label) => {
      return headers.findIndex((header) => header.textContent.includes(label));
    },
    new Date(Date.now() - 864e5).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'long',
    }),
  );
  expect(yesterdayColumn).toBeGreaterThan(0);
  const cells = await page
    .locator('.calendar-table tbody tr')
    .evaluateAll(
      (rows, index) => rows.map((row) => row.children[index].textContent),
      yesterdayColumn,
    );
  expect(cells.length).toBeGreaterThan(0);
  expect(cells.every((text) => text === 'Încheiat')).toBe(true);
});

test('„Ocupat” arată că duce la lista de așteptare', async ({page}) => {
  await page.clock.setFixedTime(todayAt(6));
  await page.setViewportSize({width: 375, height: 812});
  await openCalendar(page, TENNIS_ID);
  const tomorrow = isoDateIn(1);
  await page.getByRole('button', {name: spokenDate(tomorrow)}).click();

  const busy = page.getByRole('link', {
    name: `Intră pe lista de așteptare pentru 10:00 – 12:00 din ${spokenDate(tomorrow)}`,
  });
  await expect(busy).toContainText('intră pe listă');
  await expect(
    page.getByText('Ocupat (intră pe lista de așteptare)'),
  ).toBeVisible();
  await expect(
    page.getByText(/te poți înscrie pe lista\s+de așteptare/),
  ).toBeVisible();
});
