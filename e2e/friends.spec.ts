import { expect, test } from '@playwright/test';
import {
  befriend,
  createArticle,
  friendRequest,
  sendFriendRequest,
  userPage,
} from './support/app';

test('R-30 profile page', async ({ browser }) => {
  const owner = await userPage(browser);
  const pub = await createArticle(owner.page, { visibility: 'Public' });
  const friendsOnly = await createArticle(owner.page, {
    visibility: 'Friends',
  });
  const priv = await createArticle(owner.page, { visibility: 'Private' });

  const stranger = await userPage(browser);
  await stranger.page.goto(`/u/${owner.user.username}`);
  await expect(
    stranger.page.getByRole('heading', { level: 1, name: owner.user.username }),
  ).toBeVisible();
  await expect(
    stranger.page.getByRole('link', { name: pub.title }),
  ).toBeVisible();
  await expect(stranger.page.getByText(friendsOnly.title)).toHaveCount(0);
  await expect(stranger.page.getByText(priv.title)).toHaveCount(0);

  const friend = await userPage(browser);
  await befriend(owner, friend);
  await friend.page.goto(`/u/${owner.user.username}`);
  await expect(
    friend.page.getByRole('link', { name: pub.title }),
  ).toBeVisible();
  await expect(
    friend.page.getByRole('link', { name: friendsOnly.title }),
  ).toBeVisible();
  await expect(friend.page.getByText(priv.title)).toHaveCount(0);
});

test('R-31 send a friend request', async ({ browser }) => {
  const me = await userPage(browser);
  const other = await userPage(browser);
  await sendFriendRequest(me, other);
  await me.page.reload();
  await expect(
    me.page.getByRole('button', { name: 'Request sent' }),
  ).toBeVisible();
});

test('R-32 accept or decline a request in Settings', async ({ browser }) => {
  const me = await userPage(browser);
  const accepted = await userPage(browser);
  const declined = await userPage(browser);
  await sendFriendRequest(accepted, me);
  await sendFriendRequest(declined, me);
  const acceptedArticle = await createArticle(accepted.page, {
    visibility: 'Friends',
  });
  const myArticle = await createArticle(me.page, { visibility: 'Friends' });

  await me.page.goto('/settings');
  await friendRequest(me.page, accepted.user.username)
    .getByRole('button', { name: 'Accept' })
    .click();
  await friendRequest(me.page, declined.user.username)
    .getByRole('button', { name: 'Decline' })
    .click();
  await expect(friendRequest(me.page, accepted.user.username)).toHaveCount(0);
  await expect(friendRequest(me.page, declined.user.username)).toHaveCount(0);
  const friends = me.page.getByRole('region', { name: 'Friends' });
  await expect(friends.getByText(accepted.user.username)).toBeVisible();
  await expect(friends.getByText(declined.user.username)).toHaveCount(0);

  await me.page.goto(acceptedArticle.url);
  await expect(
    me.page.getByRole('heading', { level: 1, name: acceptedArticle.title }),
  ).toBeVisible();
  await accepted.page.goto(myArticle.url);
  await expect(
    accepted.page.getByRole('heading', { level: 1, name: myArticle.title }),
  ).toBeVisible();

  const response = await declined.page.goto(myArticle.url);
  expect(response?.status()).toBe(404);
  await declined.page.goto(`/u/${me.user.username}`);
  await expect(
    declined.page.getByRole('button', { name: 'Add friend' }),
  ).toBeVisible();
});

test('R-33 remove a friend', async ({ browser }) => {
  const me = await userPage(browser);
  const friend = await userPage(browser);
  await befriend(me, friend);
  const mine = await createArticle(me.page, { visibility: 'Friends' });
  const theirs = await createArticle(friend.page, { visibility: 'Friends' });

  await me.page.goto('/settings');
  await me.page
    .getByRole('region', { name: 'Friends' })
    .getByRole('listitem')
    .filter({ hasText: friend.user.username })
    .getByRole('button', { name: 'Remove' })
    .click();
  await expect(
    me.page
      .getByRole('region', { name: 'Friends' })
      .getByText(friend.user.username),
  ).toHaveCount(0);

  expect((await me.page.goto(theirs.url))?.status()).toBe(404);
  expect((await friend.page.goto(mine.url))?.status()).toBe(404);
});

test('R-31 two people who ask each other become friends', async ({
  browser,
}) => {
  const me = await userPage(browser);
  const other = await userPage(browser);
  const profile = `/u/${other.user.username}`;
  await me.page.goto(profile);
  await sendFriendRequest(other, me);

  // This page was opened before the request came in.
  await me.page.getByRole('button', { name: 'Add friend' }).click();
  await expect(me.page.getByText('You are friends')).toBeVisible();
  await other.page.reload();
  await expect(other.page.getByText('You are friends')).toBeVisible();
});

test('R-32 accept a request on the profile of who sent it', async ({
  browser,
}) => {
  const me = await userPage(browser);
  const other = await userPage(browser);
  await sendFriendRequest(other, me);
  await me.page.goto(`/u/${other.user.username}`);
  await me.page.getByRole('button', { name: 'Accept request' }).click();
  await expect(me.page.getByText('You are friends')).toBeVisible();
});

test('R-31 no friend button on my own profile or when signed out', async ({
  browser,
}) => {
  const me = await userPage(browser);
  const anon = await (await browser.newContext()).newPage();
  for (const page of [me.page, anon]) {
    await page.goto(`/u/${me.user.username}`);
    await expect(
      page.getByRole('heading', { level: 1, name: me.user.username }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add friend' })).toHaveCount(
      0,
    );
  }
});

test('R-32 Settings asks a signed-out visitor to sign in', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
