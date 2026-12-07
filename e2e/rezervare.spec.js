// Fluxul principal: catalog → calendar → rezervare → Rezervările mele →
// anulare, parcurs ca un student.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  bookSlot,
  isoDateIn,
  logIn,
  openCalendarOnDay,
} from './helpers.js';

// Peste 3 zile, ca rezervarea să poată fi și anulată (minimum 24 de ore).
const DAY = isoDateIn(3);
const FACILITY = 'Teren baschet';
const HOURS = '8:00 – 10:00';

test('studentul rezervă un interval și apoi îl anulează', async ({page}) => {
  await logIn(page, ACCOUNTS.client);

  // Calendarul: intervalul e liber și duce la pagina de confirmare.
  const slot = await openCalendarOnDay(page, FACILITY, DAY, HOURS);
  await slot.click();
  await expect(
    page.getByRole('heading', {name: 'Confirmă rezervarea'}),
  ).toBeVisible();

  // Regulamentul trebuie acceptat înainte de confirmare.
  const confirm = page.getByRole('button', {name: 'Confirmă rezervarea'});
  await expect(confirm).toBeDisabled();
  await page
    .getByLabel('Am citit și sunt de acord cu regulamentul sălii')
    .check();
  await confirm.click();
  await expect(
    page.getByRole('heading', {name: 'Rezervare confirmată'}),
  ).toBeVisible();

  // Rezervarea apare în „Rezervările mele”, ca viitoare și confirmată.
  await page.getByRole('link', {name: 'Vezi rezervările mele'}).click();
  const upcoming = page.getByRole('region', {name: 'Rezervări viitoare'});
  const booking = upcoming.getByRole('listitem').filter({hasText: FACILITY});
  await expect(booking).toContainText('8:00 – 10:00');
  await expect(booking).toContainText('Confirmată');

  // Anularea, cu confirmare: rezervarea trece în istoric ca „Anulată”.
  await booking.getByRole('button', {name: /Anulează/}).click();
  await booking.getByRole('button', {name: 'Da, anulează'}).click();
  await expect(page.getByRole('status')).toContainText(
    'Rezervarea a fost anulată.',
  );
  const history = page.getByRole('region', {name: 'Istoric rezervări'});
  await expect(
    history.getByRole('listitem').filter({hasText: FACILITY}),
  ).toContainText('Anulată');

  // Intervalul e din nou liber în calendar.
  await expect(
    await openCalendarOnDay(page, FACILITY, DAY, HOURS),
  ).toBeVisible();
});

test('un interval ocupat nu mai poate fi rezervat de altcineva', async ({
  page,
}) => {
  // Ana rezervă intervalul, apoi Mihai îl găsește ocupat.
  await logIn(page, ACCOUNTS.client);
  await bookSlot(page, FACILITY, DAY, HOURS);
  await page.getByRole('button', {name: 'Ieșire'}).click();

  await logIn(page, ACCOUNTS.otherClient);
  const slot = await openCalendarOnDay(page, FACILITY, DAY, HOURS);

  await expect(slot).toHaveCount(0);
});
