import { expect, test, type Locator, type Page } from '@playwright/test';
import colours from '../src/lib/hero-colours.json';
import { createArticle, signUp, userPage } from './support/app';

function ground(page: Page) {
  return page
    .getByRole('main')
    .evaluate((main) =>
      getComputedStyle(main).getPropertyValue('--ground').trim(),
    );
}

async function expectCreditOn(art: Locator, scope: Page | Locator) {
  const picture = (await art.boundingBox())!;
  for (const part of [
    scope.getByText('Illustration by Test Artist'),
    scope.locator('.fab-logo'),
  ]) {
    const box = (await part.boundingBox())!;
    expect(box.y).toBeGreaterThan(picture.y + picture.height * 0.9);
    expect(box.y + box.height).toBeLessThan(picture.y + picture.height);
    expect(box.x).toBeGreaterThan(picture.x);
    expect(box.x + box.width).toBeLessThan(picture.x + picture.width);
  }
}

/** It fills its box unstretched, and nothing catches the mouse over it: the credit lets it through. */
async function expectFilledBox(art: Locator, box: Locator) {
  await expect
    .poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await art.evaluate((img) => img.scrollIntoView({ block: 'start' }));
  const shown = await art.evaluate((img: HTMLImageElement) => {
    const { left, top, width, height } = img.getBoundingClientRect();
    const covered: string[] = [];
    for (const x of [0.02, 0.25, 0.5, 0.75, 0.98])
      for (const y of [0.01, 0.05, 0.3, 0.6, 0.8, 0.95]) {
        const [px, py] = [left + width * x, top + height * y];
        const first = document.elementFromPoint(px, py);
        if (first !== img) covered.push(`${x},${y}: ${first?.className}`);
      }
    const fades = [
      img.parentElement!,
      img.closest('.hero-side, article')!,
    ].flatMap((box) =>
      ['::before', '::after'].filter(
        (part) => getComputedStyle(box, part).content !== 'none',
      ),
    );
    return {
      covered,
      fades,
      fit: getComputedStyle(img).objectFit,
    };
  });
  expect(shown.covered).toEqual([]);
  expect(shown.fades).toEqual([]);
  expect(shown.fit).toBe('cover');
  const [picture, frame] = [
    (await art.boundingBox())!,
    (await box.boundingBox())!,
  ];
  // The box may have a line along one side.
  expect(Math.abs(picture.width - frame.width)).toBeLessThan(3);
  expect(Math.abs(picture.height - frame.height)).toBeLessThan(3);
}

test('R-71 an article looks like its hero', async ({ browser, page }) => {
  await signUp(page);
  const dorinthea = await createArticle(page, {
    hero: 'Dorinthea Ironsong',
    deckId: null,
  });
  const { page: reader } = await userPage(browser);
  await reader.goto(dorinthea.url);
  for (const viewer of [page, reader]) {
    const art = viewer.getByRole('img', { name: 'Dorinthea Ironsong' });
    await expect(art).toHaveAttribute(
      'src',
      /^\/hero-art\/Dorinthea%20Ironsong\.png\?v=\d+$/,
    );
    await expect
      .poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(60);
    for (const width of [1400, 800]) {
      await viewer.setViewportSize({ width, height: 900 });
      await expectFilledBox(
        art,
        viewer.locator(width > 960 ? '.hero-side' : '.hero-full'),
      );
      await expectCreditOn(art, viewer);
    }
    expect(await ground(viewer)).toBe(colours['Dorinthea Ironsong'].ground);
  }
});

test('R-71 a panel in the lists looks like its hero', async ({
  browser,
  page,
}) => {
  await signUp(page);
  const dorinthea = await createArticle(page, {
    hero: 'Dorinthea Ironsong',
    deckId: null,
  });
  const { page: reader } = await userPage(browser);
  for (const [viewer, list] of [
    [page, '/'],
    [reader, '/public'],
  ] as const) {
    await viewer.goto(list);
    const panel = viewer
      .getByRole('article')
      .filter({ hasText: dorinthea.title });
    const art = panel.getByRole('img', { name: 'Dorinthea Ironsong' });
    await expect(art).toHaveAttribute(
      'src',
      /^\/hero-art\/Dorinthea%20Ironsong\.png\?v=\d+&size=small$/,
    );
    await art.scrollIntoViewIfNeeded();
    await expectFilledBox(art, panel.locator('.panel-picture'));
    await expectCreditOn(art, panel);
    const [picture, whole] = [
      (await art.boundingBox())!,
      (await panel.boundingBox())!,
    ];
    expect(picture.height).toBeCloseTo(whole.height, 0);
    expect(
      await panel.evaluate((element) =>
        getComputedStyle(element).getPropertyValue('--ground').trim(),
      ),
    ).toBe(colours['Dorinthea Ironsong'].ground);
  }
});

test('R-71 a hero without full art shows the card in its own colours', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page, { hero: 'Viserai, the Forsaken', deckId: null });
  const card = page.getByRole('img', { name: 'Viserai, the Forsaken' });
  await expect(card).toHaveAttribute('src', /^\/api\/cards\//);
  await expect(page.getByText('Illustration by')).toHaveCount(0);
  expect(await ground(page)).toBe(colours['Viserai, the Forsaken'].ground);
  await page.getByLabel('Hero side').selectOption('Back');
  await expect
    .poll(() => ground(page))
    .toBe(colours['Viserai, Usurper'].ground);
  await expect(card).toHaveAttribute('src', /side=back/);

  // Art of another version of the hero is not used.
  await createArticle(page, {
    hero: 'Dorinthea',
    format: 'Silver Age',
    deckId: null,
  });
  await expect(
    page.getByRole('img', { name: 'Dorinthea', exact: true }),
  ).toHaveAttribute('src', /^\/api\/cards\//);
});

test('R-71 lists get a small picture', async ({ request }) => {
  const art = '/hero-art/Dorinthea%20Ironsong.png';
  for (const [url, type] of [
    [art, 'image/png'],
    [`${art}?size=small`, 'image/jpeg'],
    [`${art}?size=other`, 'image/png'],
  ])
    expect((await request.get(url)).headers()['content-type']).toBe(type);
});

test('R-71 only pictures of heroes are served', async ({ request }) => {
  const picture = await request.get('/hero-art/Dorinthea%20Ironsong.png');
  expect(picture.status()).toBe(200);
  expect(picture.headers()['content-type']).toBe('image/png');
  for (const file of [
    'sources.json',
    'none.png',
    '..%2F..%2F..%2Fpackage.json',
    '..%5C..%5C..%5Cpackage.json',
  ])
    expect((await request.get(`/hero-art/${file}`)).status()).toBe(404);
});
