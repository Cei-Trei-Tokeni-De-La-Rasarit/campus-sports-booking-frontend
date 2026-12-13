// Pagina „Confirmă rezervarea” (KAN-153): bifa regulamentului stă lângă
// butonul de confirmare, iar după confirmare apar detaliile rezervării.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, isoDateIn, logIn, openCalendarOnDay} from './helpers.js';

const FACILITY = 'Sală fitness';
// Peste 5 zile: în ziua a treia, seed.sql blochează sala pentru mentenanță.
const DAY = isoDateIn(5);
const ACCEPT_LABEL = 'Am citit și sunt de acord cu regulamentul sălii';

test('pe telefon, bifa și butonul de confirmare se văd împreună', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.otherClient);
  await (await openCalendarOnDay(page, FACILITY, DAY, '14:00 – 16:00')).click();
  // Lățimea de telefon abia acum: pe telefon calendarul pornește pe „Zi”.
  await page.setViewportSize({width: 375, height: 812});

  const accept = page.getByLabel(ACCEPT_LABEL);
  const confirm = page.getByRole('button', {name: 'Confirmă rezervarea'});
  await expect(accept).toBeInViewport();
  await expect(confirm).toBeInViewport();

  // Cu tastatura, după bifă urmează direct butonul de confirmare.
  await accept.check();
  await accept.focus();
  await page.keyboard.press('Tab');
  await expect(confirm).toBeFocused();
});

test('după confirmare apar locul și termenul până la care se poate anula', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.otherClient);
  await (await openCalendarOnDay(page, FACILITY, DAY, '12:00 – 14:00')).click();
  await page.getByLabel(ACCEPT_LABEL).check();
  await page.getByRole('button', {name: 'Confirmă rezervarea'}).click();

  const details = page.getByRole('region', {name: 'Detaliile rezervării'});
  await expect(details).toContainText(FACILITY);
  await expect(details).toContainText('Complexul sportiv, Corp A');
  await expect(details).toContainText('12:00 – 14:00');
  // Termenul e cu 24 de ore înainte: ziua de dinainte, la 12:00.
  await expect(details).toContainText(
    /Poți anula sau reprograma rezervarea până .*, ora 12:00/,
  );
  await expect(
    details.getByRole('link', {name: 'Vezi rezervările mele'}),
  ).toBeVisible();
});
