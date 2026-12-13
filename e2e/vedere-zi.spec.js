// Vederea pe zi în calendar (KAN-147): comutatorul „Săptămână / Zi”,
// navigarea între zile, rezervarea din vederea pe zi și deschiderea pe „Zi”
// pe telefon.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, bookSlot, isoDateIn, logIn, spokenDate} from './helpers.js';

const FACILITY = 'Teren baschet';
// Reîmprospătarea automată a calendarului (KAN-146).
const REFRESH_MS = 30_000;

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
 * Deschide calendarul sălii din catalog și așteaptă intervalele.
 * @param {import('@playwright/test').Page} page
 */
async function openCalendar(page) {
  await page.goto('/catalog');
  await page
    .getByRole('article')
    .filter({hasText: FACILITY})
    .getByRole('link', {name: 'Vezi calendar'})
    .click();
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);
  // Seara, calendarul se deschide pe ziua următoare (KAN-156); testele
  // numără zilele de la azi.
  await page.getByRole('button', {name: 'Azi', exact: true}).click();
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);
}

/**
 * Butonul unei vederi din comutatorul „Săptămână / Zi”.
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 * @return {import('@playwright/test').Locator}
 */
function viewButton(page, name) {
  return page
    .getByRole('group', {name: 'Vedere'})
    .getByRole('button', {name, exact: true});
}

/**
 * Apasă „Ziua următoare” de câte ori e nevoie.
 * @param {import('@playwright/test').Page} page
 * @param {number} times
 */
async function goForward(page, times) {
  for (let i = 0; i < times; i += 1) {
    await page.getByRole('button', {name: 'Ziua următoare →'}).click();
  }
}

test('pe „Zi” se vede o singură zi și se trece peste capătul săptămânii', async ({
  page,
}) => {
  await openCalendar(page);
  await expect(viewButton(page, 'Săptămână')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await viewButton(page, 'Zi').click();
  await expect(viewButton(page, 'Zi')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(dayTitle(isoDateIn(0)))).toBeVisible();
  await expect(page.getByRole('button', {name: /Săptămâna/})).toHaveCount(0);

  // Peste 7 zile suntem sigur în săptămâna următoare.
  const nextWeekDay = isoDateIn(7);
  await goForward(page, 7);
  await expect(page.getByText(dayTitle(nextWeekDay))).toBeVisible();
  await expect(
    page.getByRole('link', {
      name: `Rezervă intervalul 18:00 – 20:00 din ${spokenDate(nextWeekDay)}`,
    }),
  ).toBeVisible();
  // O singură coloană de zi, plus coloana cu orele.
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  const otherDayLinks = page.getByRole('link', {
    name: new RegExp(
      `Rezervă intervalul .* din (?!${spokenDate(nextWeekDay)})`,
    ),
  });
  await expect(otherDayLinks).toHaveCount(0);

  await page.getByRole('button', {name: '← Ziua anterioară'}).click();
  await expect(page.getByText(dayTitle(isoDateIn(6)))).toBeVisible();

  // Înapoi pe „Săptămână”: tabelul are din nou cel puțin 5 zile.
  await viewButton(page, 'Săptămână').click();
  await expect(
    page.getByRole('button', {name: 'Săptămâna următoare →'}),
  ).toBeVisible();
  expect(await page.getByRole('columnheader').count()).toBeGreaterThan(5);
});

test('o zi fără intervale afișează un mesaj', async ({page}) => {
  await openCalendar(page);
  await viewButton(page, 'Zi').click();
  // Ieri nu are intervale: datele de demo încep de azi.
  await page.getByRole('button', {name: '← Ziua anterioară'}).click();
  await expect(page.getByText(dayTitle(isoDateIn(-1)))).toBeVisible();
  await expect(
    page.getByText('Nu există intervale în această zi.'),
  ).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('rezervarea pornește și din vederea pe zi', async ({page}) => {
  const day = isoDateIn(4);
  const hours = '12:00 – 14:00';
  await logIn(page, ACCOUNTS.manager);
  await openCalendar(page);
  await viewButton(page, 'Zi').click();
  await goForward(page, 4);
  await expect(page.getByText(dayTitle(day))).toBeVisible();

  await page
    .getByRole('link', {
      name: `Rezervă intervalul ${hours} din ${spokenDate(day)}`,
    })
    .click();
  await page
    .getByLabel('Am citit și sunt de acord cu regulamentul sălii')
    .check();
  await page.getByRole('button', {name: 'Confirmă rezervarea'}).click();
  await expect(
    page.getByRole('heading', {name: 'Rezervare confirmată'}),
  ).toBeVisible();
});

test('pe telefon calendarul se deschide pe „Zi” și încape pe ecran', async ({
  page,
}) => {
  await page.setViewportSize({width: 375, height: 812});
  await openCalendar(page);
  await expect(viewButton(page, 'Zi')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(dayTitle(isoDateIn(0)))).toBeVisible();

  // Mâine are sigur intervale; tabelul zilei nu trebuie derulat lateral.
  await goForward(page, 1);
  const table = page.locator('.calendar-table-wrapper');
  await expect(table).toBeVisible();
  const fits = await table.evaluate(
    (element) => element.scrollWidth <= element.clientWidth,
  );
  expect(fits).toBe(true);
});

test('vederea pe zi se actualizează singură', async ({page, browser}) => {
  const day = isoDateIn(4);
  const hours = '10:00 – 12:00';
  await page.clock.install();
  await openCalendar(page);
  await viewButton(page, 'Zi').click();
  await goForward(page, 4);
  const freeSlot = page.getByRole('link', {
    name: `Rezervă intervalul ${hours} din ${spokenDate(day)}`,
  });
  await expect(freeSlot).toBeVisible();

  // Alt utilizator rezervă intervalul, în alt browser.
  const {baseURL, locale, timezoneId} = test.info().project.use;
  const context = await browser.newContext({baseURL, locale, timezoneId});
  const otherPage = await context.newPage();
  await logIn(otherPage, ACCOUNTS.manager);
  await bookSlot(otherPage, FACILITY, day, hours);
  await context.close();

  await page.clock.fastForward(REFRESH_MS);
  await expect(
    page.getByRole('link', {
      name: `Intră pe lista de așteptare pentru ${hours} din ${spokenDate(day)}`,
    }),
  ).toBeVisible();
  await expect(viewButton(page, 'Zi')).toHaveAttribute('aria-pressed', 'true');
});
