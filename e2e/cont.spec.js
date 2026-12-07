// Crearea contului (tab-ul „Cont nou”) și limita de încercări greșite la
// autentificare (KAN-127), cu frontend-ul și backend-ul pornite împreună.
import {expect, test} from '@playwright/test';

import {ACCOUNTS} from './helpers.js';

const PASSWORD = 'parola-sigura-2026';

/**
 * O adresă nouă la fiecare rulare, ca testele să nu depindă unul de altul.
 * @param {string} prefix
 * @return {string}
 */
function newEmail(prefix) {
  return `${prefix}.${Date.now()}@student.usv.ro`;
}

/**
 * Deschide pagina de autentificare pe tab-ul „Cont nou”.
 * @param {import('@playwright/test').Page} page
 */
async function openRegisterTab(page) {
  await page.goto('/autentificare');
  await page.getByRole('tab', {name: 'Cont nou'}).click();
}

/**
 * Creează un cont din tab-ul „Cont nou” și așteaptă intrarea în aplicație.
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 * @param {string} email
 */
async function register(page, name, email) {
  await openRegisterTab(page);
  await page.getByLabel('Nume și prenume').fill(name);
  await page.getByLabel('E-mail instituțional').fill(email);
  await page.getByLabel('Parolă').fill(PASSWORD);
  await page.getByRole('button', {name: 'Creează contul'}).click();
  await expect(page.getByRole('button', {name: 'Ieșire'})).toBeVisible();
}

/**
 * Completează formularul de autentificare și îl trimite.
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 * @param {string} password
 */
async function submitLogin(page, email, password) {
  await page.getByLabel('E-mail instituțional').fill(email);
  await page.getByLabel('Parolă').fill(password);
  await page.getByRole('button', {name: 'Autentificare', exact: true}).click();
}

test('studentul își creează cont și se poate autentifica din nou', async ({
  page,
}) => {
  const email = newEmail('ioana.rusu');
  await register(page, 'Ioana Rusu', email);

  // Contul nou intră direct în aplicație.
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(page.getByText('Ioana Rusu')).toBeVisible();

  await page.getByRole('button', {name: 'Ieșire'}).click();
  await page.goto('/autentificare');
  await submitLogin(page, email, PASSWORD);

  await expect(page.getByRole('button', {name: 'Ieșire'})).toBeVisible();
  await expect(page.getByText('Ioana Rusu')).toBeVisible();
});

test('emailul din alt domeniu și parola scurtă se opresc în formular', async ({
  page,
}) => {
  // Formularul nu trebuie să trimită nimic la server dacă datele sunt greșite.
  const registerRequests = [];
  page.on('request', (sent) => {
    if (sent.url().endsWith('/auth/inregistrare')) {
      registerRequests.push(sent);
    }
  });

  await openRegisterTab(page);
  await page.getByLabel('Nume și prenume').fill('Ion Pop');
  await page.getByLabel('E-mail instituțional').fill('ion.pop@gmail.com');
  await page.getByLabel('Parolă').fill('1234567');
  await page.getByRole('button', {name: 'Creează contul'}).click();

  await expect(
    page.getByText(
      'Folosește adresa instituțională (@student.usv.ro sau @usv.ro).',
    ),
  ).toBeVisible();
  await expect(
    page.getByText('Parola trebuie să aibă cel puțin 8 caractere.'),
  ).toBeVisible();
  await expect(page.getByLabel('E-mail instituțional')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(registerRequests).toHaveLength(0);
  await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(0);
});

test('o adresă care are deja cont primește mesajul serverului', async ({
  page,
}) => {
  await openRegisterTab(page);
  await page.getByLabel('Nume și prenume').fill('Ana Popescu');
  await page.getByLabel('E-mail instituțional').fill(ACCOUNTS.client);
  await page.getByLabel('Parolă').fill(PASSWORD);
  await page.getByRole('button', {name: 'Creează contul'}).click();

  await expect(page.getByRole('alert')).toHaveText(
    'Există deja un cont înregistrat cu această adresă de email.',
  );
  await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(0);
});

test('după 5 parole greșite contul se blochează, chiar și pentru parola corectă', async ({
  page,
}) => {
  // Un cont doar pentru acest test, ca blocarea să nu atingă alte teste.
  const email = newEmail('blocare.login');
  await register(page, 'Cont Blocare', email);
  await page.getByRole('button', {name: 'Ieșire'}).click();

  await page.goto('/autentificare');
  for (let attempt = 1; attempt <= 5; attempt++) {
    await submitLogin(page, email, `parola-gresita-${attempt}`);
    await expect(page.getByRole('alert')).toHaveText(
      'Email sau parolă incorectă.',
    );
  }

  await submitLogin(page, email, PASSWORD);

  await expect(page.getByRole('alert')).toHaveText(
    'Prea multe încercări. Încearcă din nou peste câteva minute.',
  );
  await expect(page.getByRole('button', {name: 'Ieșire'})).toHaveCount(0);
});
