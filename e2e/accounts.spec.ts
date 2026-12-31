import { expect, test, type Page } from '@playwright/test';
import {
  createArticle,
  latestLinkInEmailTo,
  newUser,
  openSignUp,
  signIn,
  signOut,
  signUp,
} from './support/app';

async function googleLogin(page: Page, sub: string, email: string) {
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.locator('input[name="username"]').fill(sub);
  await page
    .locator('textarea[name="claims"]')
    .fill(JSON.stringify({ sub, email, email_verified: true, name: sub }));
  await page.getByRole('button', { name: /sign-in/i }).click();
}

test('R-01 sign up with email and password', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);
  await signIn(page, user);
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
});

test('R-02 sign in with Google', async ({ page }) => {
  const user = newUser();
  await page.goto('/');
  await googleLogin(page, user.username, user.email);
  await page.getByLabel('Username').fill(user.username);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();

  await signOut(page);
  await googleLogin(page, user.username, user.email);
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
  await expect(page.getByLabel('Username')).toHaveCount(0);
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
    other.getByRole('region', { name: 'My articles' }),
  ).toBeVisible();
});

test('R-04 reset a forgotten password', async ({ page }) => {
  const user = await signUp(page);
  await signOut(page);

  await page.getByRole('link', { name: 'Forgot password' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();

  const link = await latestLinkInEmailTo(user.email);
  await page.goto(link);
  const newPassword = `${user.password}-new`;
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Reset password' }).click();

  await signIn(page, { ...user, password: newPassword });
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
  await signOut(page);

  await signIn(page, user);
  await expect(page.getByText('Invalid email or password')).toBeVisible();
});

test('R-05 signed-out visitors', async ({ browser, page }) => {
  const author = await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/');
  await expect(visitor.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Sign up' })).toBeVisible();
  await expect(
    visitor.getByRole('region', { name: 'My articles' }),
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

test('R-01 signing in without a connection keeps what was typed', async ({
  page,
}) => {
  await page.goto('/');
  await page.route('**/api/auth/**', (route) => route.abort());
  await signIn(page, newUser());
  await expect(page.getByText('Something went wrong')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(/@example\.test$/);
});
