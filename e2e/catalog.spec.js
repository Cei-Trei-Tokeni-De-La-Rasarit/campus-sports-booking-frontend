// Filtrele din catalog (KAN-137): căutarea după nume, sportul, capacitatea,
// ordinea și „Doar săli disponibile azi”, folosite de un vizitator fără cont.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

// Sălile active din seed.sql, în ordinea implicită („Cele mai noi”). Bazinul
// didactic e în mentenanță, deci nu apare în catalog.
const ALL_FACILITIES = [
  'Teren baschet',
  'Sală fitness',
  'Teren sintetic 1',
  'Sala de tenis Nr. 3',
];
const NO_RESULTS = 'Nu există săli care să corespundă filtrelor alese.';

/**
 * Verifică numele sălilor afișate, în ordinea de pe pagină.
 * @param {import('@playwright/test').Page} page
 * @param {Array<string>} names
 */
async function expectFacilities(page, names) {
  await expect(
    page.getByRole('article').getByRole('heading', {level: 2}),
  ).toHaveText(names);
}

test('căutarea găsește sălile după o parte din nume', async ({page}) => {
  await page.goto('/catalog');
  await expectFacilities(page, ALL_FACILITIES);

  // Literele mari și spațiile de la capete nu contează.
  const search = page.getByLabel('Caută sala:');
  await search.fill('  TEREN ');
  await expectFacilities(page, ['Teren baschet', 'Teren sintetic 1']);

  await search.fill('patinoar');
  await expect(page.getByText(NO_RESULTS)).toBeVisible();
  await expectFacilities(page, []);

  // Fără text, catalogul e din nou complet.
  await search.clear();
  await expectFacilities(page, ALL_FACILITIES);
});

test('sportul și capacitatea se aplică împreună', async ({page}) => {
  await page.goto('/catalog');
  const sport = page.getByLabel('Sport:');
  const capacity = page.getByLabel('Capacitate:');

  // Doar sporturile sălilor active, în ordine alfabetică.
  await expect(sport.getByRole('option')).toHaveText([
    'Toate',
    'Baschet',
    'Fitness',
    'Fotbal',
    'Tenis',
  ]);

  // Terenul de baschet are exact 10 locuri, deci intră la „10+ locuri”.
  await capacity.selectOption('10+ locuri');
  await expectFacilities(page, [
    'Teren baschet',
    'Sală fitness',
    'Teren sintetic 1',
  ]);

  await sport.selectOption('Fotbal');
  await expectFacilities(page, ['Teren sintetic 1']);

  // Sala de tenis are 4 locuri: sportul se potrivește, capacitatea nu.
  await sport.selectOption('Tenis');
  await expect(page.getByText(NO_RESULTS)).toBeVisible();

  await capacity.selectOption('Oricare');
  await expectFacilities(page, ['Sala de tenis Nr. 3']);
});

test('sălile se ordonează după nume și după capacitate', async ({page}) => {
  await page.goto('/catalog');
  await expectFacilities(page, ALL_FACILITIES);

  const order = page.getByLabel('Ordonează:');
  await order.selectOption('Nume A–Z');
  await expectFacilities(page, [
    'Sala de tenis Nr. 3',
    'Sală fitness',
    'Teren baschet',
    'Teren sintetic 1',
  ]);

  // De la cea mai mare la cea mai mică: 15, 14, 10 și 4 locuri.
  await order.selectOption('Capacitate');
  await expectFacilities(page, [
    'Sală fitness',
    'Teren sintetic 1',
    'Teren baschet',
    'Sala de tenis Nr. 3',
  ]);
});

test('„Doar săli disponibile azi” ascunde sălile fără intervale', async ({
  page,
}) => {
  // O sală fără nicio zi deschisă nu are intervale, deci e „Nimic liber azi” la
  // orice oră rulează testul.
  const closedFacility = 'Sală fără program';
  await logIn(page, ACCOUNTS.administrator);
  await page.getByRole('link', {name: 'Facilități'}).click();
  await page.getByRole('button', {name: 'Adaugă facilitate'}).click();
  await page.getByLabel('Nume', {exact: true}).fill(closedFacility);
  await page.getByLabel('Sport', {exact: true}).fill('Volei');
  await page.getByLabel('Locație', {exact: true}).fill('Corp C');
  await page.getByLabel('Capacitate', {exact: true}).fill('12');
  await page.getByRole('button', {name: 'Salvează'}).click();
  await expect(
    page.getByText(`Facilitatea „${closedFacility}” a fost adăugată.`),
  ).toBeVisible();

  await page.getByRole('link', {name: 'Catalog'}).click();
  const card = page.getByRole('article').filter({hasText: closedFacility});
  await expect(card).toContainText('Nimic liber azi');

  // În timpul încărcării rămân cardurile vechi (estompate); așteptăm
  // răspunsul, adică dispariția sălii din listă.
  const onlyToday = page.getByLabel('Doar săli disponibile azi');
  await onlyToday.check();
  await expect(page.getByText('Se încarcă sălile…')).toHaveCount(0);
  await expect(card).toHaveCount(0);
  await expect(page.getByText('Nimic liber azi')).toHaveCount(0);

  await onlyToday.uncheck();
  await expect(card).toBeVisible();

  // Ștergem sala, ca celelalte teste să găsească datele din seed.sql.
  await page.getByRole('link', {name: 'Facilități'}).click();
  await page
    .getByRole('article')
    .filter({hasText: closedFacility})
    .getByRole('button', {name: 'Editează'})
    .click();
  await page.getByRole('button', {name: 'Șterge sala'}).click();
  await page
    .getByRole('group', {name: 'Confirmare ștergere'})
    .getByRole('button', {name: 'Da, șterge'})
    .click();
  await expect(
    page.getByText(`Facilitatea „${closedFacility}” a fost ștearsă.`),
  ).toBeVisible();
});
