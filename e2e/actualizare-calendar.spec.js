// Calendarul se actualizează singur (KAN-146): sloturile se cer din nou la
// 30 de secunde și când utilizatorul revine pe tab. Ceasul paginii e
// controlat de test (page.clock), ca să nu așteptăm 30 de secunde reale.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  bookSlot,
  isoDateIn,
  logIn,
  openCalendarOnDay,
  spokenDate,
} from './helpers.js';

const FACILITY = 'Teren baschet';
// Ziua și orele nu sunt folosite de alte teste.
const DAY = isoDateIn(5);
const REFRESH_MS = 30_000;
const UPDATE_FAILED = 'Calendarul nu s-a putut actualiza';

/**
 * Linkul spre lista de așteptare, care apare doar pe un interval ocupat.
 * @param {import('@playwright/test').Page} page
 * @param {string} hours
 * @return {import('@playwright/test').Locator}
 */
function busySlot(page, hours) {
  return page.getByRole('link', {
    name: `Intră pe lista de așteptare pentru ${hours} din ${spokenDate(DAY)}`,
  });
}

/**
 * Rezervă intervalul ca alt utilizator (administratorul), în alt browser.
 * @param {import('@playwright/test').Browser} browser
 * @param {string} hours
 */
async function bookAsSomeoneElse(browser, hours) {
  const {baseURL, locale, timezoneId} = test.info().project.use;
  const context = await browser.newContext({baseURL, locale, timezoneId});
  const otherPage = await context.newPage();
  await logIn(otherPage, ACCOUNTS.administrator);
  await bookSlot(otherPage, FACILITY, DAY, hours);
  await context.close();
}

/**
 * Face pagina să creadă că tab-ul e ascuns sau vizibil, ca la schimbarea
 * tab-ului în browser.
 * @param {import('@playwright/test').Page} page
 * @param {boolean} hidden
 */
async function setTabHidden(page, hidden) {
  await page.evaluate((isHidden) => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => isHidden,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('o rezervare făcută de altcineva apare fără reîncărcare', async ({
  page,
  browser,
}) => {
  const hours = '18:00 – 20:00';
  await page.clock.install();
  const freeSlot = await openCalendarOnDay(page, FACILITY, DAY, hours);
  await expect(freeSlot).toBeVisible();
  await expect(page.getByText(/^Actualizat la \d{2}:\d{2}$/)).toBeVisible();

  await bookAsSomeoneElse(browser, hours);
  // Fără reîmprospătare, pagina arată încă intervalul ca liber.
  await expect(freeSlot).toBeVisible();

  await page.clock.fastForward(REFRESH_MS);
  await expect(busySlot(page, hours)).toBeVisible();
  await expect(freeSlot).toHaveCount(0);
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);
});

test('cu tab-ul ascuns nu se trimit cereri; la revenire, da', async ({
  page,
  browser,
}) => {
  const hours = '16:00 – 18:00';
  await page.clock.install();
  const freeSlot = await openCalendarOnDay(page, FACILITY, DAY, hours);
  await expect(freeSlot).toBeVisible();

  const slotRequests = [];
  page.on('request', (request) => {
    if (request.url().includes('/sloturi')) {
      slotRequests.push(request.url());
    }
  });
  await setTabHidden(page, true);
  await bookAsSomeoneElse(browser, hours);
  await page.clock.fastForward(REFRESH_MS * 2);
  await page.waitForTimeout(500);
  expect(slotRequests).toHaveLength(0);
  await expect(freeSlot).toBeVisible();

  // Revenirea pe tab cere imediat sloturile, fără să așteptăm intervalul.
  await setTabHidden(page, false);
  await expect(busySlot(page, hours)).toBeVisible();
  expect(slotRequests.length).toBeGreaterThan(0);
});

test('o actualizare eșuată păstrează calendarul și afișează un mesaj', async ({
  page,
}) => {
  const hours = '14:00 – 16:00';
  await page.clock.install();
  const freeSlot = await openCalendarOnDay(page, FACILITY, DAY, hours);
  await expect(freeSlot).toBeVisible();

  const slotsUrl = /\/sloturi\?/;
  await page.route(slotsUrl, (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({mesaj: 'Eroare de test.'}),
    }),
  );
  await page.clock.fastForward(REFRESH_MS);
  await expect(page.getByText(UPDATE_FAILED)).toBeVisible();
  // Datele de dinainte rămân pe ecran.
  await expect(page.getByRole('table')).toBeVisible();
  await expect(freeSlot).toBeVisible();

  // La următoarea actualizare reușită, mesajul dispare.
  await page.unroute(slotsUrl);
  await page.clock.fastForward(REFRESH_MS);
  await expect(page.getByText(UPDATE_FAILED)).toHaveCount(0);
  await expect(freeSlot).toBeVisible();
});
