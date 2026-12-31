import { expect, test } from '@playwright/test';
import {
  befriend,
  createArticle,
  deckUrl,
  recordTable,
  signUp,
  userPage,
} from './support/app';

test('R-10 create an article from a Fabrary deck', async ({ page }) => {
  await signUp(page);
  const { title } = await createArticle(page, { deckId: 'TOL-VISERAI-A' });

  await expect(page).toHaveURL(/\/articles\/[^/]+$/);
  await expect(
    page.getByRole('img', { name: 'Viserai, Rune Blood' }),
  ).toBeVisible();
  await expect(page.getByText('Classic Constructed')).toBeVisible();
  await expect(recordTable(page)).toBeVisible();
  await expect(
    page.getByText('Current list: Viserai Arcane Midrange'),
  ).toBeVisible();

  await page.goto('/');
  await expect(
    page
      .getByRole('region', { name: 'My articles' })
      .getByRole('link', { name: title }),
  ).toBeVisible();
});

test('R-11 reject a bad Fabrary URL', async ({ page }) => {
  await signUp(page);
  for (const url of [
    deckUrl('TOL-DOES-NOT-EXIST'),
    'https://example.com/not-a-deck',
  ]) {
    const title = `Bad ${url}`;
    await page.goto('/');
    await page.getByRole('button', { name: 'Create article' }).click();
    await page.getByLabel('Fabrary deck URL').fill(url);
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'could not be read',
    );

    await page.goto('/');
    await expect(
      page
        .getByRole('region', { name: 'My articles' })
        .getByRole('link', { name: title }),
    ).toHaveCount(0);
  }
});

test('R-12 my articles', async ({ page }) => {
  await signUp(page);
  const pub = await createArticle(page, { visibility: 'Public' });
  const priv = await createArticle(page, { visibility: 'Private' });
  const friends = await createArticle(page, { visibility: 'Friends' });

  await page.goto('/');
  const mine = page.getByRole('region', { name: 'My articles' });
  for (const a of [pub, priv, friends]) {
    await expect(mine.getByRole('link', { name: a.title })).toBeVisible();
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
  const mine = page.getByRole('region', { name: 'My articles' });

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
    deckId: 'TOL-KANO-BLITZ',
    visibility: 'Public',
  });
  const hidden = await createArticle(page, { visibility: 'Private' });

  const { page: reader } = await userPage(browser);
  await reader.goto('/');
  const publicList = reader.getByRole('region', { name: 'Public articles' });
  const titles = await publicList.getByRole('article').allInnerTexts();
  const newerIndex = titles.findIndex((t) => t.includes(newer.title));
  const olderIndex = titles.findIndex((t) => t.includes(older.title));
  expect(newerIndex).toBeGreaterThanOrEqual(0);
  expect(olderIndex).toBeGreaterThan(newerIndex);
  await expect(publicList.getByText(hidden.title)).toHaveCount(0);

  const card = publicList.getByRole('article').filter({ hasText: older.title });
  await expect(
    card.getByRole('img', { name: 'Viserai, Rune Blood' }),
  ).toBeVisible();
  await expect(card).toContainText(author.username);
  await expect(card).toContainText('Viserai, Rune Blood');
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

  await me.page.goto('/');
  const friendsList = me.page.getByRole('region', {
    name: "Friends' articles",
  });
  await expect(
    friendsList.getByRole('link', { name: shared.title }),
  ).toBeVisible();
  await expect(friendsList.getByText(notShared.title)).toHaveCount(0);
});
