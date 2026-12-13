// Mentenanța unei săli (KAN-136): managerul blochează o perioadă, rezervările
// din ea se anulează, iar clienții sunt notificați.
import {expect, test} from '@playwright/test';

import {
  ACCOUNTS,
  bookSlot,
  isoDateIn,
  logIn,
  openCalendarOnDay,
  spokenDate,
  waitForWeek,
} from './helpers.js';

// Sala îi este alocată managerului, iar peste 5 zile nicio altă suită nu o
// folosește.
const FACILITY = 'Teren sintetic 1';
const DAY = isoDateIn(5);
const REASON = 'Se înlocuiește gazonul';

/**
 * Deschide pagina de mentenanță din cardul sălii din „Facilități”.
 * @param {import('@playwright/test').Page} page
 * @param {string} facility Numele sălii.
 */
async function openMaintenance(page, facility) {
  await page.getByRole('link', {name: 'Facilități'}).click();
  await page
    .getByRole('article')
    .filter({hasText: facility})
    .getByRole('link', {name: 'Mentenanță'})
    .click();
  await expect(
    page.getByRole('heading', {
      name: 'Blochează un interval pentru mentenanță',
    }),
  ).toBeVisible();
  await expect(page.getByText(facility)).toBeVisible();
  await waitForWeek(page);
}

/**
 * Butonul unui interval din calendar, în săptămâna afișată sau în următoarea.
 * @param {import('@playwright/test').Page} page
 * @param {string} interval De exemplu „ocupat 12:00 – 14:00”.
 * @return {Promise<import('@playwright/test').Locator>}
 */
async function findInterval(page, interval) {
  const button = page.getByRole('button', {
    name: `Alege intervalul ${interval} din ${spokenDate(DAY)}`,
    exact: true,
  });
  if ((await button.count()) === 0) {
    await page.getByRole('button', {name: /Săptămâna următoare/}).click();
    await waitForWeek(page);
  }
  return button;
}

/**
 * Completează perioada și motivul din formular.
 * @param {import('@playwright/test').Page} page
 * @param {{start: Array<string>, end: Array<string>, reason: string}} values
 *     Începutul și sfârșitul, fiecare ca [data, ora].
 */
async function fillForm(page, {start, end, reason}) {
  await page.getByLabel('Data început').fill(start[0]);
  await page.getByLabel('Ora început').fill(start[1]);
  await page.getByLabel('Data sfârșit').fill(end[0]);
  await page.getByLabel('Ora sfârșit').fill(end[1]);
  await page.getByLabel('Motiv').fill(reason);
}

/**
 * Apasă „Blochează intervalul”.
 * @param {import('@playwright/test').Page} page
 */
async function submit(page) {
  await page.getByRole('button', {name: 'Blochează intervalul'}).click();
}

test('mentenanța anulează rezervarea, blochează calendarul și anunță clientul', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.client);
  await bookSlot(page, FACILITY, DAY, '12:00 – 14:00');
  await page.getByRole('button', {name: 'Ieșire'}).click();

  await logIn(page, ACCOUNTS.manager);
  await openMaintenance(page, FACILITY);

  // Un click pe intervalul ocupat completează formularul.
  const busy = await findInterval(page, 'ocupat 12:00 – 14:00');
  await busy.click();
  await expect(busy).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Data început')).toHaveValue(DAY);
  await expect(page.getByLabel('Ora început')).toHaveValue('12:00');
  await expect(page.getByLabel('Data sfârșit')).toHaveValue(DAY);
  await expect(page.getByLabel('Ora sfârșit')).toHaveValue('14:00');

  // Perioada se poate prelungi; atinge și o parte din intervalul 14 – 16.
  await page.getByLabel('Ora sfârșit').fill('15:00');
  await page.getByLabel('Motiv').fill(`  ${REASON}  `);

  // „Înapoi” nu blochează nimic.
  await submit(page);
  await expect(page.getByText('O rezervare va fi anulată')).toBeVisible();
  await page.getByRole('button', {name: 'Înapoi'}).click();
  await expect(page.getByText('O rezervare va fi anulată')).toHaveCount(0);
  await expect(busy).toBeVisible();

  // Schimbarea perioadei cere o confirmare nouă, cu alt număr.
  await submit(page);
  await expect(page.getByText('O rezervare va fi anulată')).toBeVisible();
  await page.getByLabel('Ora început').fill('14:00');
  await expect(page.getByText('O rezervare va fi anulată')).toHaveCount(0);
  await submit(page);
  await expect(
    page.getByText('Nicio rezervare nu va fi anulată'),
  ).toBeVisible();

  await page.getByLabel('Ora început').fill('12:00');
  await submit(page);
  await expect(page.getByText('O rezervare va fi anulată')).toBeVisible();
  await page.getByRole('button', {name: 'Confirmă blocarea'}).click();

  const saved = page.getByRole('status');
  await expect(saved).toContainText('O rezervare a fost anulată');
  // Calendarul s-a reîncărcat, iar formularul e gol.
  await expect(busy).toHaveCount(0);
  await expect(page.getByRole('row', {name: /^12:00 – 14:00/})).toContainText(
    'Blocat',
  );
  await expect(page.getByRole('row', {name: /^14:00 – 16:00/})).toContainText(
    'Blocat',
  );
  await expect(page.getByLabel('Motiv')).toHaveValue('');
  await saved.getByRole('link', {name: 'Vezi calendarul sălii'}).click();
  await expect(page).toHaveURL(/\/facilitati\/2\/calendar$/);
  await page.getByRole('button', {name: 'Ieșire'}).click();

  // Clientul: notificarea, rezervarea anulată și intervalele blocate.
  await logIn(page, ACCOUNTS.client);
  await page.getByRole('link', {name: /^Notificări/}).click();
  const notification = page.getByRole('main').getByRole('listitem').first();
  await expect(notification).toContainText('Mentenanță programată');
  await expect(notification).toContainText(
    `Rezervarea a fost anulată: ${REASON}`,
  );
  await page.getByRole('link', {name: 'Rezervările mele', exact: true}).click();
  await expect(
    page
      .getByRole('region', {name: 'Rezervări viitoare'})
      .getByRole('listitem')
      .filter({hasText: 'Sala de tenis Nr. 3'}),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', {name: 'Rezervări viitoare'})
      .getByRole('listitem')
      .filter({hasText: FACILITY}),
  ).toHaveCount(0);

  // Intervalul vecin, 16 – 18, rămâne liber.
  await expect(
    await openCalendarOnDay(page, FACILITY, DAY, '16:00 – 18:00'),
  ).toBeVisible();
  for (const hours of ['12:00 – 14:00', '14:00 – 16:00']) {
    await expect(
      page.getByRole('link', {
        name: `Rezervă intervalul ${hours} din ${spokenDate(DAY)}`,
      }),
    ).toHaveCount(0);
  }
});

test('datele greșite sunt semnalate lângă câmp și nu se trimit', async ({
  page,
}) => {
  const sent = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/mentenanta')) {
      sent.push(request.url());
    }
  });
  await logIn(page, ACCOUNTS.manager);
  await openMaintenance(page, FACILITY);

  // Câmpuri goale.
  await submit(page);
  for (const error of [
    'Alege data de început.',
    'Alege ora de început.',
    'Alege data de sfârșit.',
    'Alege ora de sfârșit.',
    'Scrie motivul mentenanței.',
  ]) {
    await expect(page.getByText(error)).toBeVisible();
  }
  await expect(page.getByLabel('Motiv')).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  // În trecut și doar spații la motiv.
  await fillForm(page, {
    start: [isoDateIn(-1), '10:00'],
    end: [DAY, '12:00'],
    reason: '   ',
  });
  await submit(page);
  await expect(
    page.getByText('Mentenanța trebuie să înceapă în viitor.'),
  ).toBeVisible();
  await expect(page.getByText('Scrie motivul mentenanței.')).toBeVisible();

  // Sfârșitul la aceeași oră cu începutul și un motiv prea lung.
  await fillForm(page, {
    start: [DAY, '10:00'],
    end: [DAY, '10:00'],
    reason: 'x'.repeat(256),
  });
  await submit(page);
  await expect(
    page.getByText('Sfârșitul trebuie să fie după început.'),
  ).toBeVisible();
  await expect(
    page.getByText('Motivul poate avea cel mult 255 de caractere'),
  ).toBeVisible();

  await expect(
    page.getByRole('button', {name: 'Confirmă blocarea'}),
  ).toHaveCount(0);
  expect(sent).toEqual([]);
});

test('pe o perioadă prea lungă, confirmarea apare fără număr', async ({
  page,
}) => {
  await logIn(page, ACCOUNTS.manager);
  await openMaintenance(page, FACILITY);

  await fillForm(page, {
    start: [DAY, '08:00'],
    end: [isoDateIn(60), '20:00'],
    reason: REASON,
  });
  await submit(page);
  await expect(
    page.getByText('Toate rezervările din perioadă vor fi anulate'),
  ).toBeVisible();
});

test('eroarea serverului apare în pagină, iar formularul rămâne completat', async ({
  page,
}) => {
  // Sala de fitness nu îi este alocată managerului.
  await logIn(page, ACCOUNTS.manager);
  await openMaintenance(page, 'Sală fitness');

  await fillForm(page, {
    start: [DAY, '08:00'],
    end: [DAY, '10:00'],
    reason: REASON,
  });
  await submit(page);
  await page.getByRole('button', {name: 'Confirmă blocarea'}).click();

  await expect(
    page.getByText('Poți modifica doar facilitățile alocate ție.'),
  ).toBeVisible();
  await expect(page.getByLabel('Data început')).toHaveValue(DAY);
  await expect(page.getByLabel('Motiv')).toHaveValue(REASON);
  await expect(page.getByText('Intervalul a fost blocat.')).toHaveCount(0);
});

test('clientul nu are acces la pagina de mentenanță', async ({page}) => {
  await logIn(page, ACCOUNTS.client);
  await page.goto('/facilitati/2/mentenanta');

  await expect(page.getByText('Nu ai acces la această pagină.')).toBeVisible();
  await expect(page.getByLabel('Motiv')).toHaveCount(0);
});

test('blocarea apare în „Blocări active” și se poate debloca', async ({
  page,
}) => {
  const reason = 'Revizia porților';
  await logIn(page, ACCOUNTS.manager);
  await openMaintenance(page, FACILITY);

  const free = await findInterval(page, '8:00 – 10:00');
  await free.click();
  await page.getByLabel('Motiv').fill(reason);
  await submit(page);
  await expect(page.getByText(/Rezervările anulate nu se refac/)).toHaveCount(
    0,
  );
  await page.getByRole('button', {name: 'Confirmă blocarea'}).click();
  await expect(page.getByRole('row', {name: /^8:00 – 10:00/})).toContainText(
    'Blocat',
  );

  const active = page.getByRole('region', {name: 'Blocări active'});
  const block = active.getByRole('listitem').filter({hasText: reason});
  await expect(block).toContainText('8:00 – 10:00');

  // „Renunță” nu deblochează nimic.
  await block.getByRole('button', {name: 'Deblochează'}).click();
  await expect(block).toContainText('Rezervările anulate la blocare nu se');
  await block.getByRole('button', {name: 'Renunță'}).click();
  await expect(block.getByRole('button', {name: 'Deblochează'})).toBeVisible();

  await block.getByRole('button', {name: 'Deblochează'}).click();
  await block.getByRole('button', {name: 'Confirmă deblocarea'}).click();

  await expect(active.getByRole('status')).toHaveText(
    'Blocarea a fost anulată. Un interval a redevenit liber.',
  );
  await expect(block).toHaveCount(0);
  // Intervalul se poate alege din nou: e liber în calendar.
  await expect(free).toBeVisible();
});
