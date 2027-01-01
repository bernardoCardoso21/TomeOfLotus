import {
  expect,
  type Browser,
  type Locator,
  type Page,
} from '@playwright/test';
import { randomUUID } from 'node:crypto';

export const FAKE_DECK_SOURCE = 'http://localhost:4010';
export const MAILPIT = 'http://localhost:8025';

export type Visibility = 'Public' | 'Private' | 'Friends';

export type User = { email: string; username: string; password: string };

export function newUser(): User {
  const id = randomUUID().slice(0, 8);
  return {
    email: `u${id}@example.test`,
    username: `u${id}`,
    password: `pw-${id}-Lotus!`,
  };
}

export function deckUrl(deckId: string) {
  return `https://fabrary.net/decks/${deckId}`;
}

export function today() {
  return new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export async function openSignUp(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign up' }).click();
  // The sign-in page also has an "Email" field, so wait until it is gone.
  await expect(page.getByRole('button', { name: 'Sign up' })).toBeVisible();
}

export async function signUp(page: Page, user: User = newUser()) {
  await openSignUp(page);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
  return user;
}

export async function signIn(page: Page, user: User) {
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
}

export async function userPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const user = await signUp(page);
  return { page, user };
}

export const defaultHero = 'Viserai, the Forsaken';

export async function chooseHero(
  page: Page,
  hero = defaultHero,
  format = 'Classic Constructed',
) {
  await page.getByRole('radio', { name: format }).check();
  // Exact, because "Kano" is also the start of another name.
  await page.getByRole('button', { name: hero, exact: true }).click();
}

export async function createArticle(
  page: Page,
  opts: {
    hero?: string;
    format?: string;
    /** Null leaves the deck out. */
    deckId?: string | null;
    title?: string;
    visibility?: Visibility;
  } = {},
) {
  const title = opts.title ?? `Article ${randomUUID().slice(0, 8)}`;
  const deckId = opts.deckId === undefined ? 'TOL-VISERAI-A' : opts.deckId;
  await page.goto('/articles/new');
  await chooseHero(page, opts.hero, opts.format);
  if (deckId)
    await page.getByLabel('Fabrary deck URL (optional)').fill(deckUrl(deckId));
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Visibility').selectOption(opts.visibility ?? 'Public');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: title }),
  ).toBeVisible();
  return { title, url: page.url() };
}

export function section(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title });
}

export async function addSection(page: Page, title: string) {
  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByLabel('New section title').fill(title);
  await page.getByLabel('New section title').press('Enter');
  await expect(section(page, title)).toBeVisible();
  return section(page, title);
}

export function editor(sectionLocator: Locator): Locator {
  return sectionLocator.locator('[contenteditable="true"]').first();
}

export async function waitForSaved(page: Page) {
  await expect(
    page.getByRole('status').filter({ hasText: 'Saved' }),
  ).toBeVisible();
}

export async function insertBlock(sectionLocator: Locator, command: string) {
  const ed = editor(sectionLocator);
  await ed.click();
  await ed.press('End');
  await ed.press('Enter');
  await ed.pressSequentially(`/${command}`);
  await ed.press('Enter');
}

export async function addDecklistBlock(
  sectionLocator: Locator,
  deckId: string,
) {
  await insertBlock(sectionLocator, 'decklist');
  await sectionLocator.getByLabel('Fabrary deck URL').fill(deckUrl(deckId));
  await sectionLocator.getByRole('button', { name: 'Add decklist' }).click();
  // The deck is still being read; leaving now would lose the block.
  await expect(
    sectionLocator.getByRole('group', { name: /^Decklist / }),
  ).toBeVisible();
}

type Actor = { page: Page; user: User };

export async function sendFriendRequest(from: Actor, to: Actor) {
  await from.page.goto(`/u/${to.user.username}`);
  await from.page.getByRole('button', { name: 'Add friend' }).click();
  await expect(
    from.page.getByRole('button', { name: 'Request sent' }),
  ).toBeVisible();
}

export function friendRequest(page: Page, username: string) {
  return page
    .getByRole('region', { name: 'Friend requests' })
    .getByRole('listitem')
    .filter({ hasText: username });
}

export async function befriend(a: Actor, b: Actor) {
  await sendFriendRequest(a, b);
  await b.page.goto('/settings');
  await friendRequest(b.page, a.user.username)
    .getByRole('button', { name: 'Accept' })
    .click();
  await expect(
    b.page.getByRole('region', { name: 'Friends' }).getByText(a.user.username),
  ).toBeVisible();
}

export async function expectNotFound(page: Page, url: string) {
  const response = await page.goto(url);
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
}

export function recordTable(page: Page) {
  return page.getByRole('table', { name: 'Record' });
}

export function recordRow(page: Page, hero: string) {
  return recordTable(page).getByRole('row').filter({ hasText: hero });
}

export async function registerDeck(
  deck: {
    deckId: string;
    name: string;
    hero: string;
    format: string;
    cards?: { name: string; color?: string; quantity: number }[];
  },
  results: { opponentHero: string; wins: number; losses: number }[],
) {
  const response = await fetch(`${FAKE_DECK_SOURCE}/decks/${deck.deckId}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      deck: { cards: [{ name: 'Nebula Blade', quantity: 1 }], ...deck },
      results,
    }),
  });
  expect(response.ok).toBe(true);
}

export async function failResults(deckId: string) {
  await setResults(deckId, null);
}

export async function setResults(
  deckId: string,
  results: { opponentHero: string; wins: number; losses: number }[] | null,
) {
  const response = await fetch(`${FAKE_DECK_SOURCE}/decks/${deckId}/results`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(results),
  });
  expect(response.ok).toBe(true);
}

export async function latestLinkInEmailTo(email: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await fetch(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        ).then((r) => r.json());
        const id = search.messages?.[0]?.ID;
        if (!id) return undefined;
        const message = await fetch(`${MAILPIT}/api/v1/message/${id}`).then(
          (r) => r.json(),
        );
        link = String(message.Text).match(/https?:\/\/\S+/)?.[0];
        return link;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();
  return link!;
}
