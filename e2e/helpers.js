// Funcții comune pentru testele end-to-end.
import {expect} from '@playwright/test';

// Conturile din app/database/seed.sql (backend). Parola de demo e aceeași
// pentru toate și e scrisă în comentariul de la începutul seed.sql.
export const ACCOUNTS = {
  client: 'ana.popescu@student.usv.ro',
  otherClient: 'mihai.ionescu@student.usv.ro',
  manager: 'manager.demo@usv.ro',
  administrator: 'admin.demo@usv.ro',
};
export const DEMO_PASSWORD = 'Demo-Campus-2026';

// Varianta online (KAN-150): site-ul și API-ul pe același port, în spatele
// paginii de acces. Parola e doar pentru teste; online, echipa are alta.
export const ONLINE_URL = 'http://localhost:8002';
export const E2E_ACCESS_PASSWORD = 'parola-de-acces-doar-pentru-e2e';

/**
 * Se autentifică din pagina „Autentificare”, ca un utilizator.
 * @param {import('@playwright/test').Page} page
 * @param {string} email
 */
export async function logIn(page, email) {
  await page.goto('/autentificare');
  await page.getByLabel('E-mail instituțional').fill(email);
  await page.getByLabel('Parolă').fill(DEMO_PASSWORD);
  await page.getByRole('button', {name: 'Autentificare', exact: true}).click();
  // Clopoțelul se vede la orice lățime; „Ieșire” e în meniu pe telefon.
  await expect(page.getByRole('link', {name: /^Notificări/})).toBeVisible();
}

/**
 * Data de peste `days` zile, în formatul din API (AAAA-LL-ZZ), după ora
 * României (aceeași zi ca CURRENT_DATE din seed.sql).
 * @param {number} days
 * @return {string}
 */
export function isoDateIn(days) {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return date.toLocaleDateString('sv-SE', {timeZone: 'Europe/Bucharest'});
}

/**
 * Data în cuvinte, ca în etichetele din calendar, de exemplu
 * „duminică, 13 decembrie”.
 * @param {string} isoDate AAAA-LL-ZZ.
 * @return {string}
 */
export function spokenDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('ro-RO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Textul cu ziua din capul coloanei din calendar, de exemplu „25 noiembrie”.
 * @param {string} isoDate
 * @return {string}
 */
function dayLabel(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('ro-RO', {
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Așteaptă ca săptămâna afișată să se fi încărcat: intervalele sau mesajul
 * că nu există intervale. Fără asta, testul ar decide înainte de răspunsul
 * serverului.
 * @param {import('@playwright/test').Page} page
 */
export async function waitForWeek(page) {
  await expect(page.getByText('Se încarcă intervalele…')).toHaveCount(0);
  await page
    .getByRole('table')
    .or(page.getByText('Nu există intervale în această săptămână.'))
    .first()
    .waitFor();
}

/**
 * Deschide calendarul sălii din catalog, merge la săptămâna cu ziua dată și
 * întoarce linkul intervalului (există doar dacă intervalul e liber).
 * @param {import('@playwright/test').Page} page
 * @param {string} facility Numele sălii.
 * @param {string} day Ziua, AAAA-LL-ZZ.
 * @param {string} hours Intervalul, de exemplu „8:00 – 10:00”.
 * @return {Promise<import('@playwright/test').Locator>}
 */
export async function openCalendarOnDay(page, facility, day, hours) {
  await page.goto('/catalog');
  await page
    .getByRole('article')
    .filter({hasText: facility})
    .getByRole('link', {name: 'Vezi calendar'})
    .click();
  await expect(
    page.getByRole('heading', {name: new RegExp(facility)}),
  ).toBeVisible();
  // Calendarul se deschide pe prima zi cu un interval liber (KAN-156); cu
  // „Azi” pornim mereu din săptămâna curentă.
  await waitForWeek(page);
  await page.getByRole('button', {name: 'Azi', exact: true}).click();
  // Ziua poate cădea în săptămâna următoare (de exemplu, vinerea).
  await waitForWeek(page);
  if (!(await page.getByText(dayLabel(day), {exact: true}).isVisible())) {
    await page.getByRole('button', {name: /Săptămâna următoare/}).click();
    await waitForWeek(page);
  }
  return page.getByRole('link', {
    name: `Rezervă intervalul ${hours} din ${spokenDate(day)}`,
  });
}

/**
 * Rezervă un interval liber, din catalog până la „Rezervare confirmată”.
 * @param {import('@playwright/test').Page} page
 * @param {string} facility Numele sălii.
 * @param {string} day Ziua, AAAA-LL-ZZ.
 * @param {string} hours Intervalul, de exemplu „8:00 – 10:00”.
 */
export async function bookSlot(page, facility, day, hours) {
  await (await openCalendarOnDay(page, facility, day, hours)).click();
  await page
    .getByLabel('Am citit și sunt de acord cu regulamentul sălii')
    .check();
  await page.getByRole('button', {name: 'Confirmă rezervarea'}).click();
  await expect(
    page.getByRole('heading', {name: 'Rezervare confirmată'}),
  ).toBeVisible();
}
