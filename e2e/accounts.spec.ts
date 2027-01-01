import { expect, test, type Page } from '@playwright/test';
import {
  createArticle,
  expectNotFound,
  MAILPIT,
  latestLinkInEmailTo,
  newUser,
  openSignUp,
  signIn,
  signOut,
  signUp,
} from './support/app';

async function askForReset(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Forgot password' }).click();
  // The sign-in page also has an "Email" field, so wait until it is gone.
  await expect(
    page.getByRole('button', { name: 'Send reset link' }),
  ).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();
}

async function resetPassword(page: Page, email: string, newPassword: string) {
  await askForReset(page, email);
  const link = await latestLinkInEmailTo(email);
  await page.goto(link);
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByText('Your password has been changed.')).toBeVisible();
  return link;
}

test('R-01 sign up with email and password', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);
  await signIn(page, user);
  await expect(page.getByRole('region', { name: 'My Articles' })).toBeVisible();
});

test('R-03 usernames are unique', async ({ browser, page }) => {
  const taken = await signUp(page);

  const other = await browser.newPage();
  const second = newUser();
  await openSignUp(other);
  await other.getByLabel('Email').fill(second.email);
  await other.getByLabel('Username').fill(taken.username);
  await other.getByLabel('Password').fill(second.password);
  await other.getByRole('button', { name: 'Sign up' }).click();
  await expect(other.getByText('That username is taken')).toBeVisible();

  await other.getByLabel('Username').fill(second.username);
  await other.getByRole('button', { name: 'Sign up' }).click();
  await expect(
    other.getByRole('region', { name: 'My Articles' }),
  ).toBeVisible();
});

test('R-04 reset a forgotten password', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);

  const newPassword = `${user.password}-new`;
  await resetPassword(page, user.email, newPassword);

  await signIn(page, { ...user, password: newPassword });
  await expect(page.getByRole('region', { name: 'My Articles' })).toBeVisible();
  await signOut(page);

  await signIn(page, user);
  await expect(page.getByText('Invalid email or password')).toBeVisible();
});

test('R-04 an unknown email gets the same answer', async ({ page }) => {
  const known = await signUp(page);
  await signOut(page);
  const unknown = newUser();
  await askForReset(page, unknown.email);
  await askForReset(page, known.email);

  // Once the later mail is there, an earlier one would be too.
  await latestLinkInEmailTo(known.email);
  const search = await fetch(
    `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${unknown.email}"`)}`,
  ).then((r) => r.json());
  expect(search.messages).toHaveLength(0);
});

test('R-04 a reset link works once', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);
  const link = await resetPassword(page, user.email, `${user.password}-new`);

  await page.goto(link);
  await expect(page.getByText('This link no longer works')).toBeVisible();
  await expect(page.getByLabel('New password')).toHaveCount(0);
  await page.getByRole('link', { name: 'Forgot password' }).click();
  await expect(
    page.getByRole('button', { name: 'Send reset link' }),
  ).toBeVisible();
});

test('R-04 a reset ends the links of earlier emails', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);
  await askForReset(page, user.email);
  const earlier = await latestLinkInEmailTo(user.email);
  await askForReset(page, user.email);
  await expect
    .poll(() => latestLinkInEmailTo(user.email), { timeout: 15_000 })
    .not.toBe(earlier);
  await page.goto(await latestLinkInEmailTo(user.email));
  await page.getByLabel('New password').fill(`${user.password}-new`);
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByText('Your password has been changed.')).toBeVisible();

  await page.goto(earlier);
  await expect(page.getByText('This link no longer works')).toBeVisible();
});

test('R-04 a reset signs out other browsers', async ({ browser, page }) => {
  const user = await signUp(page);
  const other = await (await browser.newContext()).newPage();
  await resetPassword(other, user.email, `${user.password}-new`);

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('R-05 signed-out visitors', async ({ browser, page }) => {
  const author = await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/');
  await expect(visitor.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Sign up' })).toBeVisible();
  await expect(
    visitor.getByRole('region', { name: 'My Articles' }),
  ).toHaveCount(0);

  await visitor.goto(article.url);
  await expect(
    visitor.getByRole('heading', { level: 1, name: article.title }),
  ).toBeVisible();

  await visitor.goto(`/u/${author.username}`);
  await expect(
    visitor.getByRole('heading', { level: 1, name: author.username }),
  ).toBeVisible();
});

test('R-05 an unknown profile is not found', async ({ page }) => {
  await expectNotFound(page, '/u/nobody-here');
});

test('R-01 signing in without a connection keeps what was typed', async ({
  page,
}) => {
  await page.goto('/');
  await page.route('**/api/auth/**', (route) => route.abort());
  await signIn(page, newUser());
  await expect(page.getByText('Something went wrong')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(/@example\.test$/);
});
