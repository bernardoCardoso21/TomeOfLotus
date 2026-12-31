import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  addDecklistBlock,
  addSection,
  createArticle,
  recordRow,
  recordTable,
  registerDeck,
  setResults,
  signUp,
  userPage,
} from './support/app';

test('R-50 record against every legal hero', async ({ browser, page }) => {
  await signUp(page);
  const article = await createArticle(page, {
    deckId: 'TOL-VISERAI-A',
    visibility: 'Public',
  });

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await expect(recordRow(reader.page, 'Dorinthea Ironsong')).toContainText(
    '3-1',
  );
  await expect(recordRow(reader.page, 'Bravo, Showstopper')).toContainText(
    '1-2',
  );
  await expect(recordRow(reader.page, 'Katsu, the Wanderer')).toContainText(
    '0-0',
  );
  await expect(
    recordRow(reader.page, 'Rhinar, Reckless Rampage'),
  ).toContainText('0-0');
  // Living Legend heroes are retired: listed only when there are games.
  await expect(recordRow(reader.page, 'Kano, Dracai of Aether')).toHaveCount(0);
  // Young heroes are not legal in Classic Constructed.
  await expect(
    recordTable(reader.page).getByRole('row', { name: /^Kano\b(?!,)/ }),
  ).toHaveCount(0);
  expect(
    await recordTable(reader.page).getByRole('row').count(),
  ).toBeGreaterThan(40);
});

test('R-51 latest list', async ({ page }) => {
  await signUp(page);
  await createArticle(page, { deckId: 'TOL-VISERAI-A' });
  await addSection(page, 'Section 1');
  await addSection(page, 'Section 2');
  await addSection(page, 'Section 3');
  const fourth = await addSection(page, 'Section 4');
  await addDecklistBlock(fourth, 'TOL-VISERAI-B');

  await page.reload();
  await expect(page.getByText('Current list: Viserai Aggro v2')).toBeVisible();
  await expect(recordRow(page, 'Dorinthea Ironsong')).toContainText('5-0');
  await expect(recordRow(page, 'Kano, Dracai of Aether')).toContainText('0-2');
});

test('R-52 toggle to an older list', async ({ page }) => {
  await signUp(page);
  await createArticle(page, { deckId: 'TOL-VISERAI-A' });
  const s = await addSection(page, 'Switched lists');
  await addDecklistBlock(s, 'TOL-VISERAI-B');
  await expect(recordRow(page, 'Dorinthea Ironsong')).toContainText('5-0');

  const list = page.getByLabel('List');
  await list.selectOption({ label: 'Viserai Arcane Midrange' });
  await expect(recordRow(page, 'Dorinthea Ironsong')).toContainText('3-1');
  await expect(recordRow(page, 'Bravo, Showstopper')).toContainText('1-2');

  await list.selectOption({ label: 'Viserai Aggro v2 (current)' });
  await expect(recordRow(page, 'Dorinthea Ironsong')).toContainText('5-0');
});

test('R-53 refresh results', async ({ browser, page }) => {
  const deckId = `TOL-REFRESH-${randomUUID().slice(0, 8)}`;
  await registerDeck(
    {
      deckId,
      name: 'Refresh test',
      hero: 'Viserai, Rune Blood',
      format: 'Classic Constructed',
    },
    [{ opponentHero: 'Rhinar, Reckless Rampage', wins: 1, losses: 0 }],
  );
  await signUp(page);
  const article = await createArticle(page, { deckId, visibility: 'Public' });
  await expect(recordRow(page, 'Rhinar, Reckless Rampage')).toContainText(
    '1-0',
  );

  await setResults(deckId, [
    { opponentHero: 'Rhinar, Reckless Rampage', wins: 2, losses: 1 },
  ]);
  await page.reload();
  await expect(recordRow(page, 'Rhinar, Reckless Rampage')).toContainText(
    '1-0',
  );

  await page.getByRole('button', { name: 'Refresh results' }).click();
  await expect(recordRow(page, 'Rhinar, Reckless Rampage')).toContainText(
    '2-1',
  );

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await expect(
    recordRow(reader.page, 'Rhinar, Reckless Rampage'),
  ).toContainText('2-1');
});
