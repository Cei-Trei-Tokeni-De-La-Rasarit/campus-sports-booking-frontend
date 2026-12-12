// Notificările (KAN-130): apar după rezervare și anulare, clopoțelul arată
// câte sunt necitite, iar utilizatorul le marchează ca citite.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, bookSlot, isoDateIn, logIn} from './helpers.js';

// Altă sală decât în rezervare.spec.js, ca istoricul Anei de acolo să aibă
// doar rezervarea lui. Peste 4 zile, ca rezervarea să se poată anula.
const FACILITY = 'Teren sintetic 1';
const DAY = isoDateIn(4);
const HOURS = '8:00 – 10:00';
// La cât timp recitește clopoțelul numărul (ca în Header.jsx).
const REFRESH_MS = 60_000;

/**
 * Textul notificării pentru intervalul rezervat, de exemplu
 * „Teren sintetic 1 · joi, 10 decembrie · 08:00 – 10:00”.
 * @return {string}
 */
function slotText() {
  const [year, month, day] = DAY.split('-').map(Number);
  const date = new Date(year, month - 1, day).toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return `${FACILITY} · ${date} · 08:00 – 10:00`;
}

/**
 * Verifică numărul de notificări necitite de pe clopoțel.
 * @param {import('@playwright/test').Page} page
 * @param {number} count
 */
async function expectUnread(page, count) {
  const bell = page.getByRole('link', {name: /^Notificări/});
  await expect(bell).toHaveAccessibleName(
    count > 0 ? `Notificări (${count} necitite)` : 'Notificări',
  );
  await expect(bell).toHaveText(count > 0 ? String(count) : '');
}

/**
 * Deschide pagina „Notificări” de pe clopoțel și întoarce notificările.
 * @param {import('@playwright/test').Page} page
 * @return {Promise<import('@playwright/test').Locator>}
 */
async function openNotifications(page) {
  await page.getByRole('link', {name: /^Notificări/}).click();
  await expect(page.getByRole('heading', {name: 'Notificări'})).toBeVisible();
  await expect(page.getByText('Se încarcă notificările…')).toHaveCount(0);
  return page.getByRole('main').getByRole('listitem');
}

/**
 * Anulează rezervarea de la FACILITY din „Rezervările mele”.
 * @param {import('@playwright/test').Page} page
 */
async function cancelBooking(page) {
  await page.getByRole('link', {name: 'Rezervările mele', exact: true}).click();
  const booking = page
    .getByRole('region', {name: 'Rezervări viitoare'})
    .getByRole('listitem')
    .filter({hasText: FACILITY});
  await booking.getByRole('button', {name: /Anulează/}).click();
  await booking.getByRole('button', {name: 'Da, anulează'}).click();
  await expect(page.getByRole('status')).toContainText(
    'Rezervarea a fost anulată.',
  );
}

test.beforeEach(async ({page}) => {
  await logIn(page, ACCOUNTS.client);
  // Testele folosesc același cont: fiecare pornește fără notificări necitite.
  await openNotifications(page);
  const markAll = page.getByRole('button', {name: 'Marchează toate ca citite'});
  if (await markAll.isVisible()) {
    await markAll.click();
  }
  await expectUnread(page, 0);
});

test('rezervarea trimite o notificare, care se marchează ca citită', async ({
  page,
}) => {
  await bookSlot(page, FACILITY, DAY, HOURS);

  const first = (await openNotifications(page)).first();
  await expectUnread(page, 1);
  await expect(first).toContainText('Rezervare confirmată');
  await expect(first).toContainText(slotText(), {ignoreCase: true});

  // Un click o marchează ca citită: nu mai e buton, iar numărul dispare.
  await first.getByRole('button').click();
  await expect(first.getByRole('button')).toHaveCount(0);
  await expectUnread(page, 0);

  // Rămâne citită și după reîncărcare, deci s-a salvat pe server.
  await page.reload();
  await expect(first).toContainText('Rezervare confirmată');
  await expect(first.getByRole('button')).toHaveCount(0);
  await expectUnread(page, 0);

  // Intervalul redevine liber pentru celelalte teste.
  await cancelBooking(page);
});

test('anularea trimite altă notificare, iar toate se pot marca odată', async ({
  page,
}) => {
  await bookSlot(page, FACILITY, DAY, HOURS);
  await cancelBooking(page);

  // Cea mai nouă e prima: anularea, apoi confirmarea.
  const items = await openNotifications(page);
  await expectUnread(page, 2);
  await expect(items.nth(0)).toContainText('Rezervare anulată');
  await expect(items.nth(0)).toContainText(slotText(), {ignoreCase: true});
  await expect(items.nth(1)).toContainText('Rezervare confirmată');

  const markAll = page.getByRole('button', {name: 'Marchează toate ca citite'});
  await markAll.click();

  await expect(markAll).toHaveCount(0);
  await expect(items.getByRole('button')).toHaveCount(0);
  await expectUnread(page, 0);
});

test('clopoțelul arată notificările noi fără schimbarea paginii', async ({
  page,
  browser,
}) => {
  await page.clock.install();
  await page.reload();
  await expectUnread(page, 0);

  // Același cont rezervă din alt browser; acolo numărul apare imediat.
  const {baseURL, locale, timezoneId} = test.info().project.use;
  const context = await browser.newContext({baseURL, locale, timezoneId});
  const otherPage = await context.newPage();
  await logIn(otherPage, ACCOUNTS.client);
  await bookSlot(otherPage, FACILITY, DAY, HOURS);
  await expectUnread(otherPage, 1);

  // Pagina deschisă îl află la următoarea reîmprospătare.
  await expectUnread(page, 0);
  await page.clock.fastForward(REFRESH_MS);
  await expectUnread(page, 1);

  await cancelBooking(otherPage);
  await expectUnread(otherPage, 2);
  await context.close();

  // La revenirea pe tab, numărul se recitește fără să aștepte minutul.
  await expectUnread(page, 1);
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
  await expectUnread(page, 2);

  // Un click pe clopoțel recitește lista, chiar dacă e deja deschisă.
  const items = await openNotifications(page);
  await expect(items.nth(0)).toContainText('Rezervare anulată');
  await expect(items.nth(1)).toContainText('Rezervare confirmată');
});
