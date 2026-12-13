// Lista de așteptare (KAN-139): înscrierea din calendar, ieșirea de pe listă
// și preluarea intervalului eliberat din „Rezervările mele”.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  DEMO_PASSWORD,
  bookSlot,
  isoDateIn,
  logIn,
  spokenDate,
} from './helpers.js';

// Peste 6 zile, nicio altă suită nu folosește sala de tenis.
const FACILITY = 'Sala de tenis Nr. 3';
const FACILITY_ID = 1;
const DAY = isoDateIn(6);

/**
 * Deschide un browser separat pentru al doilea utilizator, autentificat.
 * @param {import('@playwright/test').Browser} browser
 * @param {string} email
 * @return {Promise<{context: Object, page: Object}>}
 */
async function openAs(browser, email) {
  const {baseURL, locale, timezoneId} = test.info().project.use;
  const context = await browser.newContext({baseURL, locale, timezoneId});
  const page = await context.newPage();
  await logIn(page, email);
  return {context, page};
}

/**
 * Din calendarul sălii, deschide pagina listei de așteptare a unui interval
 * ocupat.
 * @param {import('@playwright/test').Page} page
 * @param {string} hours Intervalul, de exemplu „12:00 – 14:00”.
 */
async function openWaitlist(page, hours) {
  await page.goto(`/facilitati/${FACILITY_ID}/calendar`);
  await expect(page.getByRole('table')).toBeVisible();
  const link = page.getByRole('link', {
    name: `Intră pe lista de așteptare pentru ${hours} din ${spokenDate(DAY)}`,
  });
  // Ziua poate cădea în săptămâna următoare.
  if ((await link.count()) === 0) {
    await page.getByRole('button', {name: /Săptămâna următoare/}).click();
  }
  await link.click();
  await expect(
    page.getByRole('heading', {name: 'Intervalul nu mai este disponibil'}),
  ).toBeVisible();
}

/**
 * Anulează rezervarea de la FACILITY din „Rezervări viitoare”, ca datele să
 * rămână ca înainte pentru celelalte suite.
 * @param {import('@playwright/test').Page} page
 * @param {string} hours
 */
async function cancelBooking(page, hours) {
  await page.goto('/rezervari');
  const booking = page
    .getByRole('region', {name: 'Rezervări viitoare'})
    .getByRole('listitem')
    .filter({hasText: FACILITY})
    .filter({hasText: hours});
  await booking.getByRole('button', {name: /Anulează/}).click();
  await booking.getByRole('button', {name: 'Da, anulează'}).click();
  await expect(page.getByRole('status')).toContainText(
    'Rezervarea a fost anulată.',
  );
}

test('studentul preia intervalul eliberat de pe lista de așteptare', async ({
  page,
  browser,
}) => {
  const hours = '12:00 – 14:00';

  // Mihai rezervă intervalul.
  const mihai = await openAs(browser, ACCOUNTS.otherClient);
  await bookSlot(mihai.page, FACILITY, DAY, hours);

  // Ana îl găsește ocupat și intră pe lista de așteptare.
  await logIn(page, ACCOUNTS.client);
  await openWaitlist(page, hours);
  await page.getByRole('button', {name: 'Intră pe lista de așteptare'}).click();
  await expect(
    page.getByRole('heading', {name: 'Ești pe lista de așteptare'}),
  ).toBeVisible();
  await expect(page.getByText('Ești pe locul 1.')).toBeVisible();

  await page.getByRole('link', {name: 'Vezi rezervările mele'}).click();
  const waitlist = page.getByRole('region', {name: 'Lista de așteptare'});
  const entry = waitlist.getByRole('listitem').filter({hasText: FACILITY});
  await expect(entry).toContainText('Locul 1 pe listă');
  await expect(
    entry.getByRole('button', {name: 'Preia intervalul'}),
  ).toHaveCount(0);

  // Mihai anulează: intervalul i se oferă Anei.
  await cancelBooking(mihai.page, hours);
  await mihai.context.close();

  await page.reload();
  await expect(
    page.getByText('Un interval de pe lista ta de așteptare s-a eliberat.'),
  ).toBeVisible();
  await expect(entry).toContainText('Intervalul s-a eliberat');
  await expect(entry).toContainText(/Mai ai (30|29) min/);

  // Ca la o rezervare obișnuită, preluarea cere acceptarea regulamentului.
  const takeOver = entry.getByRole('button', {name: 'Preia intervalul'});
  await expect(takeOver).toBeDisabled();
  await entry.getByText('Regulamentul sălii', {exact: true}).click();
  await expect(entry.locator('.booking-rules')).toBeVisible();
  await entry
    .getByRole('checkbox', {
      name: 'Am citit și sunt de acord cu regulamentul sălii',
    })
    .check();
  await takeOver.click();

  await expect(page.getByRole('status')).toContainText(
    'Ai preluat intervalul.',
  );
  await expect(waitlist).toContainText('Nu ești pe nicio listă de așteptare.');
  await expect(
    page
      .getByRole('region', {name: 'Rezervări viitoare'})
      .getByRole('listitem')
      .filter({hasText: FACILITY})
      .filter({hasText: hours}),
  ).toBeVisible();

  await cancelBooking(page, hours);
});

test('studentul iese de pe listă, iar a doua înscriere e refuzată', async ({
  page,
  browser,
}) => {
  const hours = '14:00 – 16:00';
  const mihai = await openAs(browser, ACCOUNTS.otherClient);
  await bookSlot(mihai.page, FACILITY, DAY, hours);

  await logIn(page, ACCOUNTS.client);
  await openWaitlist(page, hours);
  await page.getByRole('button', {name: 'Intră pe lista de așteptare'}).click();
  await expect(page.getByText('Ești pe locul 1.')).toBeVisible();

  // A doua înscriere pe același interval: mesajul serverului.
  await openWaitlist(page, hours);
  await page.getByRole('button', {name: 'Intră pe lista de așteptare'}).click();
  await expect(page.getByRole('alert')).toHaveText(
    'Ești deja pe lista de așteptare pentru acest slot.',
  );

  // Ieșirea cere confirmare; „Renunță” nu schimbă nimic.
  await page.goto('/rezervari');
  const waitlist = page.getByRole('region', {name: 'Lista de așteptare'});
  const entry = waitlist.getByRole('listitem').filter({hasText: hours});
  await entry.getByRole('button', {name: 'Ieși de pe listă'}).click();
  await entry.getByRole('button', {name: 'Renunță'}).click();
  await expect(entry).toContainText('Locul 1 pe listă');

  await entry.getByRole('button', {name: 'Ieși de pe listă'}).click();
  await entry.getByRole('button', {name: 'Da, ieși'}).click();
  await expect(page.getByRole('status')).toContainText(
    'Ai ieșit de pe lista de așteptare.',
  );
  await expect(waitlist).toContainText('Nu ești pe nicio listă de așteptare.');

  await cancelBooking(mihai.page, hours);
  await mihai.context.close();
});

test('fără cont, linkul din calendar duce la autentificare și înapoi', async ({
  page,
}) => {
  const hours = '10:00 – 12:00';
  // În seed.sql, Ana are rezervat mâine 10:00 – 12:00 la sala de tenis.
  const tomorrow = isoDateIn(1);
  await page.goto(`/facilitati/${FACILITY_ID}/calendar`);
  await expect(page.getByRole('table')).toBeVisible();
  const link = page.getByRole('link', {
    name: `Intră pe lista de așteptare pentru ${hours} din ${spokenDate(tomorrow)}`,
  });
  if ((await link.count()) === 0) {
    await page.getByRole('button', {name: /Săptămâna următoare/}).click();
  }
  await link.click();
  await expect(page).toHaveURL(/\/autentificare/);

  await page.getByLabel('E-mail instituțional').fill(ACCOUNTS.otherClient);
  await page.getByLabel('Parolă').fill(DEMO_PASSWORD);
  await page.getByRole('button', {name: 'Autentificare', exact: true}).click();
  await expect(page).toHaveURL(
    new RegExp(`/lista-asteptare/\\d+\\?data=${tomorrow}$`),
  );
  await expect(
    page.getByRole('heading', {name: 'Intervalul nu mai este disponibil'}),
  ).toBeVisible();
});

test('pentru propria rezervare, pagina nu oferă înscrierea', async ({page}) => {
  const hours = '10:00 – 12:00';
  // În seed.sql, Ana are rezervat mâine 10:00 – 12:00 la sala de tenis.
  const tomorrow = isoDateIn(1);
  await logIn(page, ACCOUNTS.client);
  await page.goto(`/facilitati/${FACILITY_ID}/calendar`);
  await expect(page.getByRole('table')).toBeVisible();
  const link = page.getByRole('link', {
    name: `Intră pe lista de așteptare pentru ${hours} din ${spokenDate(tomorrow)}`,
  });
  if ((await link.count()) === 0) {
    await page.getByRole('button', {name: /Săptămâna următoare/}).click();
  }
  await link.click();

  await expect(
    page.getByRole('heading', {name: 'Ai rezervat deja acest interval'}),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {name: 'Intră pe lista de așteptare'}),
  ).toHaveCount(0);
  await page.getByRole('link', {name: 'Vezi rezervările mele'}).click();
  await expect(page).toHaveURL(/\/rezervari$/);
});

test('o înscriere ștearsă din alt tab: eroarea apare sus și lista se recitește', async ({
  page,
  browser,
}) => {
  const hours = '16:00 – 18:00';
  const mihai = await openAs(browser, ACCOUNTS.otherClient);
  await bookSlot(mihai.page, FACILITY, DAY, hours);

  await logIn(page, ACCOUNTS.client);
  await openWaitlist(page, hours);
  await page.getByRole('button', {name: 'Intră pe lista de așteptare'}).click();
  await expect(page.getByText('Ești pe locul 1.')).toBeVisible();
  await page.goto('/rezervari');
  const waitlist = page.getByRole('region', {name: 'Lista de așteptare'});
  const entry = waitlist.getByRole('listitem').filter({hasText: hours});
  await expect(entry).toBeVisible();

  // Ana iese de pe listă din alt tab.
  const otherTab = await page.context().newPage();
  await otherTab.goto('/rezervari');
  const otherEntry = otherTab
    .getByRole('region', {name: 'Lista de așteptare'})
    .getByRole('listitem')
    .filter({hasText: hours});
  await otherEntry.getByRole('button', {name: 'Ieși de pe listă'}).click();
  await otherEntry.getByRole('button', {name: 'Da, ieși'}).click();
  await expect(otherTab.getByRole('status')).toContainText(
    'Ai ieșit de pe lista de așteptare.',
  );
  await otherTab.close();

  // În primul tab, înscrierea e încă afișată; ieșirea primește 404.
  await entry.getByRole('button', {name: 'Ieși de pe listă'}).click();
  await entry.getByRole('button', {name: 'Da, ieși'}).click();
  await expect(page.getByRole('alert')).toHaveText('Înscrierea nu există.');
  await expect(waitlist).toContainText('Nu ești pe nicio listă de așteptare.');

  await cancelBooking(mihai.page, hours);
  await mihai.context.close();
});
