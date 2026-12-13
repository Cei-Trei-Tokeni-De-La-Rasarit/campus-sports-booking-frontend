// Catalogul pe telefon și pe desktop (KAN-157): primul card se vede fără
// derulare, filtrele se deschid din butonul „Filtre”, „Resetează filtrele”
// readuce lista completă, iar butoanele „Vezi calendar” sunt aliniate.
import {expect, test} from '@playwright/test';

// Sălile active din seed.sql (bazinul didactic e în mentenanță).
const ALL_FACILITIES = [
  'Teren baschet',
  'Sală fitness',
  'Teren sintetic 1',
  'Sala de tenis Nr. 3',
];

test.describe('pe telefon (375x812)', () => {
  test.use({viewport: {width: 375, height: 812}});

  test('primul card se vede fără derulare', async ({page}) => {
    await page.goto('/catalog');
    await expect(page.getByRole('article').first()).toBeInViewport();
    // Filtrele de după căutare sunt strânse în buton.
    await expect(page.getByLabel('Caută sala:')).toBeVisible();
    await expect(page.getByLabel('Sport:')).toBeHidden();
  });

  test('„Filtre” deschide filtrele și arată numărul celor active', async ({
    page,
  }) => {
    await page.goto('/catalog');
    const toggle = page.getByRole('button', {name: /^Filtre/});
    await expect(toggle).toHaveAccessibleName('Filtre');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.getByLabel('Sport:').selectOption('Fotbal');
    await expect(toggle).toHaveAccessibleName('Filtre (1)');
    await expect(
      page.getByRole('article').getByRole('heading', {level: 2}),
    ).toHaveText(['Teren sintetic 1']);

    await page.getByLabel('Doar săli disponibile azi').check();
    await expect(toggle).toHaveAccessibleName('Filtre (2)');
  });

  test('„Resetează filtrele” readuce lista completă', async ({page}) => {
    await page.goto('/catalog');
    await page.getByRole('button', {name: /^Filtre/}).click();
    await page.getByLabel('Sport:').selectOption('Tenis');
    await page.getByLabel('Capacitate:').selectOption('10+ locuri');
    await expect(
      page.getByText('Nu există săli care să corespundă filtrelor alese.'),
    ).toBeVisible();

    await page.getByRole('button', {name: 'Resetează filtrele'}).click();
    await expect(
      page.getByRole('article').getByRole('heading', {level: 2}),
    ).toHaveText(ALL_FACILITIES);
    await expect(page.getByLabel('Sport:')).toHaveValue('');
    await expect(page.getByLabel('Capacitate:')).toHaveValue('');
    await expect(
      page.getByRole('button', {name: /^Filtre/}),
    ).toHaveAccessibleName('Filtre');
  });
});

test.describe('pe desktop (1280 de pixeli)', () => {
  test.use({viewport: {width: 1280, height: 800}});

  test('butoanele „Vezi calendar” din primul rând sunt aliniate', async ({
    page,
  }) => {
    await page.goto('/catalog');
    await expect(page.getByRole('article')).toHaveCount(ALL_FACILITIES.length);
    // Fără buton „Filtre”: toate filtrele sunt vizibile.
    await expect(page.getByRole('button', {name: /^Filtre/})).toBeHidden();
    await expect(page.getByLabel('Sport:')).toBeVisible();

    // Trei carduri pe rând: le comparăm pe primele trei.
    const buttons = page.getByRole('link', {name: 'Vezi calendar'});
    const tops = [];
    for (let index = 0; index < 3; index += 1) {
      tops.push((await buttons.nth(index).boundingBox()).y);
    }
    expect(tops[1]).toBeCloseTo(tops[0], 0);
    expect(tops[2]).toBeCloseTo(tops[0], 0);
  });
});
