import { expect, test } from '@playwright/test';
import {
  addSection,
  befriend,
  createArticle,
  editor,
  expectNotFound,
  userPage,
  waitForSaved,
} from './support/app';

test("R-20 change an article's visibility or title", async ({ browser }) => {
  const owner = await userPage(browser);
  const reader = await userPage(browser);
  const article = await createArticle(owner.page, { visibility: 'Public' });

  await reader.page.goto(article.url);
  await expect(
    reader.page.getByRole('heading', { level: 1, name: article.title }),
  ).toBeVisible();

  const renamed = `${article.title} renamed`;
  await owner.page.getByLabel('Article title').fill(renamed);
  await owner.page.getByLabel('Article title').blur();
  await owner.page.getByLabel('Visibility').selectOption('Private');
  await waitForSaved(owner.page);
  await owner.page.reload();
  await expect(owner.page.getByLabel('Article title')).toHaveValue(renamed);
  await expect(owner.page.getByLabel('Visibility')).toHaveValue('private');

  await expectNotFound(reader.page, article.url);
});

test('R-21 public article', async ({ browser }) => {
  const owner = await userPage(browser);
  const article = await createArticle(owner.page, { visibility: 'Public' });

  const anon = await (await browser.newContext()).newPage();
  await anon.goto(article.url);
  await expect(
    anon.getByRole('heading', { level: 1, name: article.title }),
  ).toBeVisible();

  await anon.goto(`/u/${owner.user.username}`);
  await expect(anon.getByRole('link', { name: article.title })).toBeVisible();

  const reader = await userPage(browser);
  await reader.page.goto('/');
  await expect(
    reader.page
      .getByRole('region', { name: 'Public articles' })
      .getByRole('link', { name: article.title }),
  ).toBeVisible();
});

test('R-22 private article', async ({ browser }) => {
  const owner = await userPage(browser);
  const friend = await userPage(browser);
  await befriend(owner, friend);
  const article = await createArticle(owner.page, { visibility: 'Private' });

  await expectNotFound(friend.page, article.url);
  const anon = await (await browser.newContext()).newPage();
  await expectNotFound(anon, article.url);

  await friend.page.goto('/');
  await expect(friend.page.getByText(article.title)).toHaveCount(0);
  await friend.page.goto(`/u/${owner.user.username}`);
  await expect(friend.page.getByText(article.title)).toHaveCount(0);
});

test('R-23 friends article', async ({ browser }) => {
  const owner = await userPage(browser);
  const friend = await userPage(browser);
  const stranger = await userPage(browser);
  await befriend(owner, friend);
  const article = await createArticle(owner.page, { visibility: 'Friends' });

  await friend.page.goto(article.url);
  await expect(
    friend.page.getByRole('heading', { level: 1, name: article.title }),
  ).toBeVisible();

  await expectNotFound(stranger.page, article.url);
  const anon = await (await browser.newContext()).newPage();
  await expectNotFound(anon, article.url);
});

test('R-24 readers cannot edit', async ({ browser }) => {
  const owner = await userPage(browser);
  const article = await createArticle(owner.page, { visibility: 'Public' });
  const s = await addSection(owner.page, 'Round 1');
  await editor(s).fill('Owner notes');
  await waitForSaved(owner.page);

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await expect(reader.page.getByText('Owner notes')).toBeVisible();
  await expect(reader.page.locator('[contenteditable="true"]')).toHaveCount(0);
  for (const name of [
    'Add section',
    'Delete section',
    'Refresh results',
    'Delete',
  ]) {
    await expect(
      reader.page.getByRole('button', { name, exact: true }),
    ).toHaveCount(0);
  }
  await expect(reader.page.getByLabel('Article title')).toHaveCount(0);
  await expect(reader.page.getByLabel('Visibility')).toHaveCount(0);
});
