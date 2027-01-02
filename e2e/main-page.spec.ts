import { expect, test, type Locator, type Page } from '@playwright/test';
import { missingArt, notPlayable } from '../src/lib/left-out-heroes';
import {
  befriend,
  chooseHero,
  createArticle,
  deckUrl,
  recordTable,
  signUp,
  userPage,
} from './support/app';

const notOffered = new Set<string>([...notPlayable, ...missingArt]);

test('R-10 create an article for a hero', async ({ page }) => {
  await signUp(page);
  await page.getByRole('link', { name: 'Create article' }).click();
  await expect(page).toHaveURL('/articles/new');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL('/');

  const { title } = await createArticle(page, { deckId: 'TOL-VISERAI-A' });

  await expect(page).toHaveURL(/\/articles\/[^/]+$/);
  await expect(
    page.getByRole('img', { name: 'Viserai, the Forsaken' }),
  ).toBeVisible();
  await expect(page.getByText('Classic Constructed')).toBeVisible();
  await expect(recordTable(page)).toBeVisible();
  await expect(
    page.getByText('Current list: Viserai Arcane Midrange'),
  ).toBeVisible();

  await page.goto('/');
  await expect(
    page
      .getByRole('region', { name: 'My Articles' })
      .getByRole('link', { name: title }),
  ).toBeVisible();
});

test('R-11 reject a deck that does not fit', async ({ page }) => {
  await signUp(page);
  await page.goto('/articles/new');
  await chooseHero(page);
  const hero = page.getByText('Viserai, the Forsaken', { exact: true });
  const title = 'Bad deck';
  const url = page.getByLabel('Fabrary deck URL (optional)');
  const alert = page.getByRole('main').getByRole('alert');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Visibility').selectOption('Private');
  for (const address of [
    deckUrl('TOL-DOES-NOT-EXIST'),
    'https://example.com/not-a-deck',
  ]) {
    await url.fill(address);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(alert).toContainText('could not be read');
    await expect(url).toHaveValue(address);
  }

  await url.fill(deckUrl('TOL-KANO-SILVER'));
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(alert).toHaveText(
    'That deck is for Kano in Silver Age, not Viserai, the Forsaken in Classic Constructed.',
  );
  await expect(page.getByRole('button', { name: 'Change hero' })).toBeVisible();
  await expect(hero).toBeVisible();
  await expect(
    page.getByRole('radio', { name: 'Classic Constructed' }),
  ).toBeChecked();
  await expect(page.getByLabel('Title')).toHaveValue(title);
  await expect(page.getByLabel('Visibility')).toHaveValue('private');
  await expect(url).toHaveValue(deckUrl('TOL-KANO-SILVER'));

  // The message is about what was submitted, and goes when that changes.
  await page.getByRole('radio', { name: 'Living Legend' }).check();
  await expect(page.getByRole('button', { name: 'Change hero' })).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.getByRole('radio', { name: 'Classic Constructed' }).check();
  await expect(alert).toBeVisible();
  await page.getByRole('button', { name: 'Change hero' }).click();
  await page
    .getByRole('button', { name: 'Dorinthea Ironsong', exact: true })
    .click();
  await expect(page.getByLabel('Title')).toHaveValue(title);
  await expect(alert).toHaveCount(0);

  await page.goto('/');
  await expect(
    page
      .getByRole('region', { name: 'My Articles' })
      .getByRole('link', { name: title }),
  ).toHaveCount(0);
});

test('R-16 choose a hero from images', async ({ page }) => {
  await signUp(page);
  await page.goto('/articles/new');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(page.getByLabel('Find a hero')).toHaveCount(0);
  await expect(page.getByLabel('Title')).toBeHidden();

  const formats = page.getByRole('group', { name: 'Format' });
  await expect(formats.getByRole('radio')).toHaveCount(3);
  for (const format of ['Silver Age', 'Living Legend', 'Classic Constructed']) {
    await formats.getByRole('radio', { name: format }).check();
    await expect(page.locator('.hero-grid button').first()).toBeVisible();
    const offered = await page.locator('.hero-grid button').allInnerTexts();
    expect(offered.length).toBeGreaterThan(20);
    expect(offered.filter((name) => notOffered.has(name.trim()))).toEqual([]);
  }

  const forsaken = button('Viserai, the Forsaken');
  await expect(forsaken).toBeVisible();
  await forsaken.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      forsaken
        .locator('img')
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  for (const name of ['Viserai, Rune Blood', 'Viserai, Usurper', 'Kano']) {
    await expect(button(name)).toHaveCount(0);
  }

  const search = page.getByLabel('Find a hero');
  await search.fill('nobody at all');
  await expect(page.getByText('No hero matches.')).toBeVisible();
  await search.fill('forsak');
  await expect(page.locator('.hero-grid').getByRole('button')).toHaveCount(1);
  await search.press('Enter');
  await expect(page).toHaveURL('/articles/new');

  await forsaken.click();
  await expect(search).toHaveCount(0);
  await page.getByLabel('Title').fill('Kept title');
  await page.getByRole('radio', { name: 'Silver Age' }).check();
  await expect(page.getByLabel('Title')).toBeHidden();
  await page.getByLabel('Find a hero').fill('');
  await button('Kano').click();
  await expect(page.getByLabel('Title')).toHaveValue('Kept title');

  await page.getByRole('button', { name: 'Change hero' }).click();
  await expect(page.getByLabel('Find a hero')).toBeVisible();
  await button('Kano').click();
  await expect(page.getByLabel('Title')).toHaveValue('Kept title');

  // Arrows pass through formats where the hero is not legal.
  await page.getByRole('radio', { name: 'Classic Constructed' }).check();
  await forsaken.click();
  await page.getByRole('radio', { name: 'Classic Constructed' }).focus();
  for (const format of ['Silver Age', 'Living Legend']) {
    await page.keyboard.press('ArrowRight');
    if (format === 'Silver Age') {
      await expect(page.getByLabel('Title')).toBeHidden();
    }
    await expect(page.getByRole('radio', { name: format })).toBeChecked();
  }
  await expect(page.locator('.chosen-hero')).toContainText(
    'Viserai, the Forsaken',
  );
  await expect(page.getByLabel('Title')).toHaveValue('Kept title');
});

test('a visitor who is not signed in cannot open the new article page', async ({
  page,
}) => {
  await page.goto('/articles/new');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('R-72 one header on every page, with art on the lists', async ({
  page,
}) => {
  await signUp(page);
  const { title } = await createArticle(page);
  await page.goto('/');
  const article = await page
    .getByRole('link', { name: title })
    .getAttribute('href');
  const header = page.getByRole('banner');
  const strip = page.locator('.art-strip');
  const create = page.getByRole('link', { name: 'Create article' });
  const lists = ['/', '/public', '/friends'];
  for (const url of [...lists, '/articles/new', '/settings', article!]) {
    await page.goto(url);
    for (const width of [1400, 1000, 375]) {
      await page.setViewportSize({ width, height: 900 });
      const bar = (await header.boundingBox())!;
      expect(bar.width).toBe(width);
      if (width > 960) expect(bar.height).toBeLessThan(70);
      for (const part of [
        header.getByRole('link', { name: 'Tome of Lotus' }),
        header.getByRole('button', { name: 'Sign out' }),
        ...['My Articles', 'Public Articles', 'Friend Articles'].map((name) =>
          header.getByRole('link', { name }),
        ),
      ]) {
        const box = (await part.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
      }

      await expect(create).toHaveCount(url === '/' ? 1 : 0);
      if (lists.includes(url)) {
        const art = (await strip.boundingBox())!;
        expect(art.width).toBe(width);
        expect(art.y).toBeCloseTo(bar.y + bar.height, 0);
        expect(
          await strip.evaluate(
            (element) => getComputedStyle(element).backgroundImage,
          ),
        ).toContain('/art/strip.jpg');
      } else {
        await expect(strip).toHaveCount(0);
      }
      if (url === article) {
        const hero = (await page.locator('.hero-side').boundingBox())!;
        expect(hero.y).toBeGreaterThanOrEqual(bar.y + bar.height - 0.5);
        if (width > 960) expect(hero.y + hero.height).toBeCloseTo(900, 0);
      }
    }
  }
});

test('R-19 switch between the lists', async ({ browser }) => {
  const me = await userPage(browser);
  const friend = await userPage(browser);
  await befriend(me, friend);
  const mine = await createArticle(me.page, { visibility: 'Private' });
  const pub = await createArticle(friend.page, { visibility: 'Public' });
  const shared = await createArticle(friend.page, { visibility: 'Friends' });

  const { page } = me;
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Articles' });
  const lists = [
    { name: 'My Articles', url: '/', title: mine.title },
    { name: 'Public Articles', url: '/public', title: pub.title },
    { name: 'Friend Articles', url: '/friends', title: shared.title },
  ];
  async function expectOnly(open: (typeof lists)[number]) {
    await expect(page).toHaveURL(open.url);
    await expect(page.getByRole('region')).toHaveCount(1);
    await expect(
      page
        .getByRole('region', { name: open.name })
        .getByRole('link', { name: open.title }),
    ).toBeVisible();
    for (const { name, title } of lists) {
      const tab = tabs.getByRole('link', { name });
      if (name === open.name)
        await expect(tab).toHaveAttribute('aria-current', 'page');
      else {
        await expect(tab).not.toHaveAttribute('aria-current');
        await expect(page.getByText(title)).toHaveCount(0);
      }
    }
  }
  for (const list of [lists[1], lists[2], lists[0], lists[2]]) {
    await tabs.getByRole('link', { name: list.name }).click();
    await expectOnly(list);
  }
  await page.reload();
  await expectOnly(lists[2]);
  await page.goBack();
  await expectOnly(lists[0]);

  const visitor = await (await browser.newContext()).newPage();
  for (const { url } of lists) {
    await visitor.goto(url);
    await expect(visitor).toHaveURL('/');
    await expect(
      visitor.getByRole('button', { name: 'Sign in' }),
    ).toBeVisible();
  }
});

test('R-12 my articles', async ({ page }) => {
  await signUp(page);
  const pub = await createArticle(page, { visibility: 'Public' });
  const priv = await createArticle(page, { visibility: 'Private' });
  const friends = await createArticle(page, { visibility: 'Friends' });

  await page.goto('/');
  const mine = page.getByRole('region', { name: 'My Articles' });
  await expect(mine.getByRole('article')).toHaveCount(3);
  for (const [a, visibility] of [
    [pub, 'Public'],
    [priv, 'Private'],
    [friends, 'Friends'],
  ] as const) {
    const panel = mine.getByRole('article').filter({ hasText: a.title });
    await expect(panel.getByRole('link', { name: a.title })).toBeVisible();
    await expect(
      panel.getByRole('img', { name: 'Viserai, the Forsaken' }),
    ).toBeVisible();
    for (const fact of [
      'Viserai, the Forsaken',
      'Classic Constructed',
      '4-3',
      visibility,
      /Updated/,
    ])
      await expect(panel).toContainText(fact);
  }

  await mine.getByRole('link', { name: priv.title }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: priv.title }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add section' })).toBeVisible();
});

test('R-13 delete an article', async ({ browser, page }) => {
  await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });
  await page.goto('/');
  const mine = page.getByRole('region', { name: 'My Articles' });

  await mine.getByRole('button', { name: `Delete ${article.title}` }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(mine.getByRole('link', { name: article.title })).toBeVisible();

  await mine.getByRole('button', { name: `Delete ${article.title}` }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(mine.getByRole('link', { name: article.title })).toHaveCount(0);

  const visitor = await (await browser.newContext()).newPage();
  const response = await visitor.goto(article.url);
  expect(response?.status()).toBe(404);
});

test('R-14 public articles', async ({ browser, page }) => {
  const author = await signUp(page);
  const older = await createArticle(page, {
    deckId: 'TOL-VISERAI-A',
    visibility: 'Public',
  });
  const newer = await createArticle(page, {
    hero: 'Kano',
    format: 'Silver Age',
    deckId: 'TOL-KANO-SILVER',
    visibility: 'Public',
  });
  const hidden = await createArticle(page, { visibility: 'Private' });

  const { page: reader } = await userPage(browser);
  await reader.goto('/public');
  const publicList = reader.getByRole('region', { name: 'Public Articles' });
  const titles = await publicList.getByRole('article').allInnerTexts();
  const newerIndex = titles.findIndex((t) => t.includes(newer.title));
  const olderIndex = titles.findIndex((t) => t.includes(older.title));
  expect(newerIndex).toBeGreaterThanOrEqual(0);
  expect(olderIndex).toBeGreaterThan(newerIndex);
  await expect(publicList.getByText(hidden.title)).toHaveCount(0);

  const card = publicList.getByRole('article').filter({ hasText: older.title });
  await expect(
    card.getByRole('img', { name: 'Viserai, the Forsaken' }),
  ).toBeVisible();
  await expect(card).toContainText(author.username);
  await expect(card).toContainText('Viserai, the Forsaken');
  await expect(card).toContainText('Classic Constructed');
  await expect(card).toContainText('4-3');
  await expect(card).toContainText(/Updated/);

  await publicList.getByLabel('Hero').selectOption('Kano');
  await expect(publicList.getByText(newer.title)).toBeVisible();
  await expect(publicList.getByText(older.title)).toHaveCount(0);

  await publicList.getByLabel('Hero').selectOption('');
  await publicList.getByLabel('Format').selectOption('Classic Constructed');
  await expect(publicList.getByText(older.title)).toBeVisible();
  await expect(publicList.getByText(newer.title)).toHaveCount(0);
});

test("R-15 friends' articles", async ({ browser }) => {
  const me = await userPage(browser);
  const friend = await userPage(browser);
  const stranger = await userPage(browser);
  await befriend(me, friend);

  const shared = await createArticle(friend.page, { visibility: 'Friends' });
  const notShared = await createArticle(stranger.page, {
    visibility: 'Friends',
  });

  await me.page.goto('/friends');
  const friendsList = me.page.getByRole('region', {
    name: 'Friend Articles',
  });
  await expect(
    friendsList.getByRole('link', { name: shared.title }),
  ).toBeVisible();
  await expect(friendsList.getByText(notShared.title)).toHaveCount(0);
});

async function expectPicture(page: Page, image: Locator, file: string) {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const source = await image.getAttribute('src');
      const response = await page.request.get(source!, { maxRedirects: 0 });
      return response.headers().location;
    })
    .toBe(`http://localhost:4010/${file}`);
}

test('R-18 choose the side of a two-sided hero', async ({ browser, page }) => {
  await signUp(page);
  const { title, url } = await createArticle(page, { deckId: null });
  const name = 'Viserai, the Forsaken';
  const hero = page.getByRole('img', { name });
  const side = page.getByLabel('Hero side');
  await expect(side).toHaveValue('front');
  await expectPicture(page, hero, 'card-image.png');

  await side.selectOption('Back');
  await expectPicture(page, hero, 'card-image-back.png');
  await page.reload();
  await expect(side).toHaveValue('back');
  await expectPicture(page, hero, 'card-image-back.png');

  const { page: reader } = await userPage(browser);
  await reader.goto(url);
  await expectPicture(
    reader,
    reader.getByRole('img', { name }),
    'card-image-back.png',
  );
  await expect(reader.getByLabel('Hero side')).toHaveCount(0);
  await reader.goto('/public');
  await expectPicture(
    reader,
    reader
      .getByRole('region', { name: 'Public Articles' })
      .getByRole('article')
      .filter({ hasText: title })
      .getByRole('img', { name }),
    'card-image-back.png',
  );

  await createArticle(page, {
    hero: 'Kano',
    format: 'Silver Age',
    deckId: null,
  });
  await expect(page.getByLabel('Visibility')).toBeVisible();
  await expect(side).toHaveCount(0);
});
