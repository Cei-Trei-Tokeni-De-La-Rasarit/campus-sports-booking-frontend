// Regula de 24 de ore (KAN-152): o rezervare se poate anula sau reprograma
// doar cu cel puțin 24 de ore înainte. Ceasul browserului e mutat de test
// (page.clock), ca intervalul să fie „aproape” fără să așteptăm o zi.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  bookSlot,
  isoDateIn,
  logIn,
  openCalendarOnDay,
} from './helpers.js';

const FACILITY = 'Sală fitness';
// Peste 4 zile: în ziua a treia, seed.sql blochează sala pentru mentenanță.
const DAY = isoDateIn(4);
const LATE_WARNING =
  'Intervalul începe în mai puțin de 24 de ore: după confirmare nu mai ' +
  'poate fi anulat sau reprogramat.';
const USUAL_HINT = /Poți anula rezervarea până cu 24 de ore înainte/;

/**
 * Ora României din ziua testului, ca moment exact (decembrie: UTC+2).
 * @param {string} time De exemplu „06:00”.
 * @return {Date}
 */
function bucharestTime(time) {
  return new Date(`${DAY}T${time}:00+02:00`);
}

test('confirmarea avertizează când intervalul începe în mai puțin de 24 de ore', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.otherClient);
  await (await openCalendarOnDay(page, FACILITY, DAY, '8:00 – 10:00')).click();
  await expect(
    page.getByRole('heading', {name: 'Confirmă rezervarea'}),
  ).toBeVisible();

  // Peste 3 zile: regula obișnuită, fără avertisment.
  await expect(page.getByText(USUAL_HINT)).toBeVisible();
  await expect(page.getByText(LATE_WARNING)).toHaveCount(0);

  // Cu două ore înainte de interval: avertismentul înlocuiește regula.
  await page.clock.setFixedTime(bucharestTime('06:00'));
  await page.reload();
  await expect(page.getByText(LATE_WARNING)).toBeVisible();
  await expect(page.getByText(USUAL_HINT)).toHaveCount(0);
});

test('„Rezervările mele” spune când o rezervare nu mai poate fi anulată', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.otherClient);
  await bookSlot(page, FACILITY, DAY, '10:00 – 12:00');

  // Ziua dinainte la 11:00: au rămas 23 de ore până la 10:00.
  const dayBefore = new Date(bucharestTime('11:00') - 24 * 60 * 60 * 1000);
  await page.clock.setFixedTime(dayBefore);
  await page.goto('/rezervari');

  const upcoming = page.getByRole('region', {name: 'Rezervări viitoare'});
  const booking = upcoming
    .getByRole('listitem')
    .filter({hasText: FACILITY})
    .filter({hasText: '10:00 – 12:00'});
  await expect(booking).toContainText(
    'Nu mai poate fi anulată sau reprogramată: începe în mai puțin de 24 de ore.',
  );
  await expect(booking.getByRole('button', {name: /Anulează/})).toHaveCount(0);
});
