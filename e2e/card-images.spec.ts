import { expect, test, type Locator } from '@playwright/test';
import {
  addDecklistBlock,
  addSection,
  createArticle,
  editor,
  registerDeck,
  section,
  signUp,
  waitForSaved,
} from './support/app';

async function expectLoaded(image: Locator) {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
}

async function registerList(
  deckId: string,
  name: string,
  cards: { name: string; color: string; quantity: number }[],
) {
  await registerDeck(
    {
      deckId,
      name,
      hero: 'Viserai, the Forsaken',
      format: 'Classic Constructed',
      cards,
    },
    [],
  );
}

test('R-70 card images come from Card Vault', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (request) => hosts.add(new URL(request.url()).hostname));
  const hero = 'Viserai, the Forsaken';
  const conquer = { name: 'Command and Conquer', color: 'Red', quantity: 3 };
  await registerList('TOL-CARD-IMAGES', 'Card images', [
    conquer,
    { name: 'Nimblism', color: 'Red', quantity: 2 },
  ]);
  // The fake Card Vault cannot be reached for Snatch, which pauses searching,
  // so it comes in only after the other links are saved.
  await registerList('TOL-CARD-DOWN', 'Card Vault down', [
    conquer,
    { name: 'Snatch', color: 'Red', quantity: 1 },
  ]);
  await signUp(page);
  const { title, url } = await createArticle(page, {
    deckId: 'TOL-CARD-IMAGES',
  });
  await addDecklistBlock(await addSection(page, 'List'), 'TOL-CARD-IMAGES');
  await waitForSaved(page);

  async function expectNameOnly(list: Locator, name: string) {
    const entry = list.getByRole('listitem').filter({ hasText: name });
    await entry.scrollIntoViewIfNeeded();
    await expect(entry).toBeVisible();
    await expect(list.getByRole('img', { name })).toHaveCount(0);
  }

  await page.goto(url);
  await expectLoaded(page.getByRole('img', { name: hero }));
  const list = page.getByRole('group', { name: 'Decklist Card images' });
  await expectLoaded(list.getByRole('img', { name: conquer.name }));
  await expectNameOnly(list, 'Nimblism');

  await page.goto('/public');
  await expectLoaded(
    page
      .getByRole('region', { name: 'Public Articles' })
      .getByRole('article')
      .filter({ hasText: title })
      .getByRole('img', { name: hero }),
  );

  await page.goto(url);
  await addDecklistBlock(await addSection(page, 'Later'), 'TOL-CARD-DOWN');
  await waitForSaved(page);
  await page.reload();
  const down = page.getByRole('group', { name: 'Decklist Card Vault down' });
  await expectNameOnly(down, 'Snatch');
  await expectLoaded(down.getByRole('img', { name: conquer.name }));
  await expectLoaded(page.getByRole('img', { name: hero }));

  expect(
    [...hosts].filter(
      (host) =>
        host === 'storage.googleapis.com' || host.endsWith('cloudfront.net'),
    ),
  ).toEqual([]);
});

test('R-70 a card reference without an image is asked for once', async ({
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page);
  await editor(await addSection(page, 'Tech')).click();
  await page.keyboard.type('Side in [[Command and Con');
  await page.getByRole('option', { name: 'Command and Conquer' }).click();
  await waitForSaved(page);
  let asked = 0;
  let countFrom = false;
  await page.route('**/api/cards/*/image', (route) => {
    if (countFrom) asked++;
    return route.fulfill({ status: 404 });
  });
  await page.goto(url);
  // The hero pictures have failed and gone before the count starts.
  await expect(page.locator('.hero-side img')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  const ref = section(page, 'Tech').getByText('Command and Conquer');
  // A scroll closes the card, so the hovers below must not cause one.
  await ref.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  countFrom = true;

  for (let i = 0; i < 3; i++) {
    await ref.hover();
    await page.waitForTimeout(500);
    await page.mouse.move(0, 0);
  }

  expect(asked).toBe(1);
});

test('R-70 a picture that failed before the page was ready is left out', async ({
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page);
  await page.route('**/api/cards/*/image', (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route('**/_next/static/**/*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });

  await page.goto(url);

  await expect(page.locator('.hero-side img')).toHaveCount(0);
});
