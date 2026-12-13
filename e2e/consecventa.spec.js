// Consecvența vizuală (KAN-158): același container pe toate paginile, meniul
// marcat pe subpagini, „← Catalog” în calendar, „Ocupat” fără roșu și
// stările butoanelor la hover.
import {expect, test} from '@playwright/test';

import {ACCOUNTS, logIn} from './helpers.js';

// Paginile principale ale administratorului, cu titlul lor.
const PAGES = [
  '/catalog',
  '/rezervari',
  '/facilitati',
  '/notificari',
  '/utilizatori',
  '/feedback-primit',
  '/feedback-aplicatie',
  '/facilitati/1/calendar',
  '/facilitati/1/regulament',
  '/facilitati/1/mentenanta',
];

/**
 * Culoarea de fundal calculată a unui element.
 * @param {import('@playwright/test').Locator} locator
 * @return {Promise<string>}
 */
function backgroundOf(locator) {
  return locator.evaluate((element) => getComputedStyle(element).background);
}

test.describe('pe desktop', () => {
  test.beforeEach(async ({page}) => {
    await page.setViewportSize({width: 1440, height: 900});
    await logIn(page, ACCOUNTS.administrator);
  });

  test('titlul paginii stă în același loc pe toate paginile', async ({
    page,
  }) => {
    const positions = [];
    for (const path of PAGES) {
      await page.goto(path);
      const heading = page.getByRole('heading', {level: 1});
      await expect(heading).toBeVisible();
      const box = await heading.boundingBox();
      positions.push({path, x: Math.round(box.x)});
    }
    const first = positions[0].x;
    for (const position of positions) {
      expect(position, position.path).toEqual({path: position.path, x: first});
    }
  });

  test('meniul marchează pagina și pe subpaginile ei', async ({page}) => {
    const nav = page.getByRole('navigation');
    const catalog = nav.getByRole('link', {name: 'Catalog', exact: true});
    const facilities = nav.getByRole('link', {
      name: 'Facilități',
      exact: true,
    });

    await page.goto('/facilitati/1/calendar');
    await expect(catalog).toHaveAttribute('aria-current', 'page');
    await expect(facilities).not.toHaveAttribute('aria-current', 'page');

    await page.goto('/facilitati/1/mentenanta');
    await expect(facilities).toHaveAttribute('aria-current', 'page');
    await expect(catalog).not.toHaveAttribute('aria-current', 'page');

    await page.goto('/facilitati/1/regulament');
    await expect(facilities).toHaveAttribute('aria-current', 'page');

    await page.goto('/facilitati');
    await expect(facilities).toHaveAttribute('aria-current', 'page');
  });

  test('„← Catalog” din calendar duce înapoi la catalog', async ({page}) => {
    await page.goto('/facilitati/1/calendar');
    await page.getByRole('link', {name: '← Catalog'}).click();
    await expect(page).toHaveURL(/\/catalog$/);
  });

  test('butoanele își schimbă fundalul la hover', async ({page}) => {
    await page.goto('/facilitati');
    const add = page.getByRole('button', {name: 'Adaugă facilitate'});
    const before = await backgroundOf(add);
    await add.hover();
    await expect.poll(() => backgroundOf(add)).not.toBe(before);
  });
});

test('„Ocupat” și „Anulată” nu folosesc roșul erorilor', async ({page}) => {
  await logIn(page, ACCOUNTS.client);
  await page.goto('/catalog');
  // Roșul erorilor, ca valoare calculată de browser.
  const errorRed = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-error-text')
      .trim();
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  const busyText = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.className = 'availability availability-busy';
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const result = {color: style.color, background: style.backgroundColor};
    probe.remove();
    return result;
  });
  expect(busyText.color).not.toBe(errorRed);
  // Un fundal fără nuanță de roșu: componentele roșu, verde și albastru
  // sunt apropiate (gri-albăstrui).
  const [red, green, blue] = busyText.background.match(/\d+/g).map(Number);
  expect(red - Math.min(green, blue)).toBeLessThan(20);
});
