// Validarea formularului de facilitate (KAN-149): greșelile apar lângă
// câmpuri și nu se trimite nicio cerere cât timp un câmp e greșit.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

const CAPACITY_ERROR = 'Capacitatea e un număr întreg între 1 și 1000.';

test('câmpurile greșite au mesaj lângă ele și nu se trimit', async ({page}) => {
  const saves = [];
  // Cererile de salvare nu ajung la server: baza de test rămâne neschimbată.
  await page.route('**/facilitati', (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback();
    }
    saves.push(route.request().postDataJSON());
    return route.fulfill({status: 400, json: {mesaj: 'Eroare de la server.'}});
  });
  await logIn(page, ACCOUNTS.administrator);
  await page.getByRole('link', {name: 'Facilități'}).click();
  await page.getByRole('button', {name: 'Adaugă facilitate'}).click();

  const form = page.locator('form');
  const field = (name) => form.locator(`label:has([name="${name}"])`);
  const input = (name) => form.locator(`[name="${name}"]`);
  const save = form.getByRole('button', {name: 'Salvează'});

  // Text doar din spații și capacitate peste limită.
  await input('nume').fill('   ');
  await input('sport').fill('   ');
  await input('locatie').fill('   ');
  await input('capacitate').fill('1001');
  await save.click();
  await expect(field('nume')).toContainText('Completează numele sălii.');
  await expect(field('sport')).toContainText('Completează sportul.');
  await expect(field('locatie')).toContainText('Completează locația.');
  await expect(field('capacitate')).toContainText(CAPACITY_ERROR);
  await expect(input('nume')).toHaveAttribute('aria-invalid', 'true');

  // Rămâne greșită doar capacitatea, până la un număr întreg din interval.
  await input('nume').fill('  Sala nouă  ');
  await input('sport').fill('Volei');
  await input('locatie').fill('Corp B');
  for (const capacity of ['', '0', '-1', '2.5']) {
    await input('capacitate').fill(capacity);
    await save.click();
    await expect(field('capacitate')).toContainText(CAPACITY_ERROR);
    await expect(field('nume')).not.toContainText('Completează');
  }
  expect(saves).toHaveLength(0);

  // 1000 e permis: cererea pleacă, iar eroarea serverului apare în pagină.
  await input('capacitate').fill('1000');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('Eroare de la server.');
  await expect(form.locator('.field-error')).toHaveCount(0);
  expect(saves).toHaveLength(1);
  expect(saves[0]).toMatchObject({nume: 'Sala nouă', capacitate: 1000});
});
