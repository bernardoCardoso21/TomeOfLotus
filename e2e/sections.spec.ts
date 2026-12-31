import { expect, test, type Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  addDecklistBlock,
  addSection,
  createArticle,
  editor,
  insertBlock,
  section,
  signUp,
  today,
  userPage,
  waitForSaved,
} from './support/app';

const boardImage = path.join(__dirname, 'fixtures', 'board.png');

test('R-40 add a section', async ({ browser, page }) => {
  await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });
  await addSection(page, 'Week 1');
  const second = await addSection(page, 'Week 2');

  const regions = page.getByRole('region').filter({ hasText: /Week \d/ });
  await expect(regions).toHaveCount(2);
  await expect(regions.nth(1)).toHaveAccessibleName('Week 2');
  await expect(second).toContainText(today());

  const sectionBox = await second.boundingBox();
  const buttonBox = await page
    .getByRole('button', { name: 'Add section' })
    .boundingBox();
  expect(buttonBox!.y).toBeGreaterThan(sectionBox!.y + sectionBox!.height - 1);

  await page.reload();
  await expect(section(page, 'Week 2')).toContainText(today());

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await expect(section(reader.page, 'Week 1')).toBeVisible();
  await expect(section(reader.page, 'Week 2')).toBeVisible();
});

test('R-41 rename a section', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  await addSection(page, 'Draft title');
  // The region is named after its title, so find the field on the page instead.
  const title = page.getByLabel('Section title', { exact: true });
  await title.fill('Armory 12 Dec');
  await title.blur();
  await waitForSaved(page);

  await page.reload();
  const renamed = section(page, 'Armory 12 Dec');
  await expect(renamed).toBeVisible();
  await expect(renamed).toContainText(today());
  await expect(section(page, 'Draft title')).toHaveCount(0);
});

test('R-42 delete a section', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Doomed');
  await editor(s).fill('Some notes');
  await waitForSaved(page);

  await s.getByRole('button', { name: 'Delete section' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Cancel' })
    .click();
  await expect(section(page, 'Doomed')).toBeVisible();

  await s.getByRole('button', { name: 'Delete section' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(section(page, 'Doomed')).toHaveCount(0);
  await page.reload();
  await expect(section(page, 'Doomed')).toHaveCount(0);
  await expect(page.getByText('Some notes')).toHaveCount(0);
});

test('R-43 collapse and expand sections', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  for (const title of ['One', 'Two', 'Three']) {
    const s = await addSection(page, title);
    await editor(s).fill(`Body of ${title}`);
  }
  await waitForSaved(page);

  await page.reload();
  for (const title of ['One', 'Two', 'Three']) {
    await expect(page.getByText(`Body of ${title}`)).toBeVisible();
  }

  const two = section(page, 'Two');
  await two.getByRole('button', { name: 'Collapse' }).click();
  await expect(page.getByText('Body of Two')).toBeHidden();
  await expect(page.getByText('Body of One')).toBeVisible();
  await two.getByRole('button', { name: 'Expand' }).click();
  await expect(page.getByText('Body of Two')).toBeVisible();
});

test('R-43 a reader collapses a section, and it is open again after a reload', async ({
  browser,
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page, { visibility: 'Public' });
  await editor(await addSection(page, 'Week 1')).fill('Body of week 1');
  await waitForSaved(page);

  const reader = await browser.newPage();
  await reader.goto(url);
  const body = reader.getByText('Body of week 1');
  await expect(body).toBeVisible();
  await reader.getByRole('heading', { name: 'Week 1' }).click();
  await expect(body).toBeHidden();
  await reader.getByRole('button', { name: 'Expand' }).click();
  await expect(body).toBeVisible();
  await reader.getByRole('button', { name: 'Collapse' }).click();
  await expect(body).toBeHidden();
  await reader.reload();
  await expect(body).toBeVisible();
});

test('R-44 text block', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Notes');
  const ed = editor(s);
  await ed.click();
  await ed.pressSequentially('# Matchup plan');
  await ed.press('Enter');
  await ed.pressSequentially('Mulligan ');
  await ed.press('Control+B');
  await ed.pressSequentially('aggressively');
  await ed.press('Control+B');
  await ed.pressSequentially(' and ');
  await ed.press('Control+I');
  await ed.pressSequentially('pressure');
  await ed.press('Control+I');
  await ed.press('Enter');
  await ed.pressSequentially('- Keep Nebula Blade');
  await ed.press('Enter');
  await ed.pressSequentially('Block with Ironrot');
  await ed.press('Enter');
  await ed.press('Enter');
  await ed.pressSequentially('Guide at https://fabtcg.com ');
  await waitForSaved(page);

  await page.reload();
  const saved = section(page, 'Notes');
  await expect(
    saved.getByRole('heading', { name: 'Matchup plan' }),
  ).toBeVisible();
  await expect(
    saved.locator('strong', { hasText: 'aggressively' }),
  ).toBeVisible();
  await expect(saved.locator('em', { hasText: 'pressure' })).toBeVisible();
  await expect(
    saved.locator('[data-content-type="bulletListItem"]'),
  ).toHaveText(['Keep Nebula Blade', 'Block with Ironrot']);
  await expect(
    saved.getByRole('link', { name: 'https://fabtcg.com' }),
  ).toBeVisible();
});

test('R-45 image block', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Board states');
  await insertBlock(s, 'image');
  await s.getByRole('button', { name: 'Upload image' }).click();
  await s.locator('input[type="file"]').setInputFiles(boardImage);
  await expect(s.locator('img[src*="/images/"]')).toBeVisible();
  await s.locator('img[src*="/images/"]').click();
  await s.getByRole('button', { name: 'Edit caption' }).click();
  await page.keyboard.type('Turn 3 board');
  await page.keyboard.press('Enter');
  await waitForSaved(page);

  await page.reload();
  const saved = section(page, 'Board states');
  await expect(saved.locator('img[src*="/images/"]')).toBeVisible();
  await expect(saved.getByText('Turn 3 board')).toBeVisible();
});

test('R-45 a file that is not an image is refused', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Board states');
  await insertBlock(s, 'image');
  await s.locator('input[type="file"]').setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not an image'),
  });
  await expect(
    page.getByText('Upload failed. Use a PNG, JPEG, WebP or GIF up to 10 MB.'),
  ).toBeVisible();
  await expect(s.locator('img[src*="/images/"]')).toHaveCount(0);
});

test('R-46 card reference', async ({ browser, page }) => {
  await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });
  const s = await addSection(page, 'Tech');
  const ed = editor(s);
  await ed.click();
  await ed.pressSequentially('Side in [[Command and Con');
  await page.getByRole('option', { name: 'Command and Conquer' }).click();
  await waitForSaved(page);

  await page.reload();
  const ref = section(page, 'Tech').getByText('Command and Conquer');
  await ref.hover();
  await expect(
    page.getByRole('img', { name: 'Command and Conquer' }),
  ).toBeVisible();

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await section(reader.page, 'Tech').getByText('Command and Conquer').hover();
  await expect(
    reader.page.getByRole('img', { name: 'Command and Conquer' }),
  ).toBeVisible();
});

test('R-45 a dropped or pasted file that is not an image is refused', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Board states');
  const ed = editor(s);
  const alert = s.getByRole('alert');
  for (const file of [
    { name: 'notes.pdf', type: 'application/pdf' },
    { name: 'fake.png', type: 'image/png' },
  ]) {
    await ed.click();
    await ed.evaluate((element, { name, type }) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File(['not an image'], name, { type }));
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, file);
    await expect(alert).toContainText('Use a PNG, JPEG, WebP or GIF');
  }
});

test('R-45 pasting a web page leaves out its images', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Pasted');
  await editor(s).click();
  await editor(s).evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      'text/html',
      '<p>Quoted text</p><img src="https://elsewhere.test/spy.png">',
    );
    element.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(s).toContainText('Quoted text');
  await expect(s.locator('img[src*="elsewhere"]')).toHaveCount(0);
});

test('R-45 an image of a private article is not found for others', async ({
  browser,
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page, { visibility: 'Private' });
  const upload = (buffer: Buffer) =>
    page.request.post(`/api${new URL(url).pathname}/images`, {
      multipart: { file: { name: 'a.png', mimeType: 'image/png', buffer } },
    });
  const uploaded = await upload(await readFile(boardImage));
  expect(uploaded.status()).toBe(201);
  const image = (await uploaded.json()).url;
  expect((await upload(Buffer.from('<svg/>'))).status()).toBe(415);
  expect((await upload(Buffer.alloc(10 * 1024 * 1024 + 1))).status()).toBe(413);

  const own = await page.request.get(image);
  expect(own.headers()).toMatchObject({
    'content-type': 'image/png',
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-cache',
  });
  const stranger = await browser.newContext();
  expect((await stranger.request.get(image)).status()).toBe(404);
  const again = await stranger.request.post(
    `/api${new URL(url).pathname}/images`,
    { multipart: { file: 'x' } },
  );
  expect(again.status()).toBe(401);
});

test('R-46 writing goes on after a card reference', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Tech');
  await editor(s).click();
  await page.keyboard.type('Side in [[deja vu');
  await expect(
    page.getByRole('option', { name: 'Potion of Déjà Vu' }),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.type('against Kano');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Tech')).toContainText(
    'Side in Potion of Déjà Vu against Kano',
  );
});

test('R-42 deleting a section drops its unsaved text', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Doomed');
  await page.route('**/api/sections/*', (route) => route.abort());
  await editor(s).click();
  await page.keyboard.type('Never sent');
  await expect(
    page.getByRole('status').filter({ hasText: 'Save failed' }),
  ).toBeVisible();
  await s.getByRole('button', { name: 'Delete section' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(section(page, 'Doomed')).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: /Save|deleted/ }),
  ).toHaveCount(0);
});

async function pasteFiles(
  target: Locator,
  files: { name: string; type: string; base64: string }[],
  html?: string,
) {
  await target.click();
  await target.evaluate(
    (element, { files, html }) => {
      const clipboardData = new DataTransfer();
      if (html) clipboardData.setData('text/html', html);
      for (const { name, type, base64 } of files) {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        clipboardData.items.add(new File([bytes], name, { type }));
      }
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    { files, html },
  );
}

test('R-45 pasting an image copied from a web page uploads it', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Copied');
  const base64 = await readFile(boardImage, 'base64');
  await pasteFiles(
    editor(s),
    [{ name: 'image.png', type: 'image/png', base64 }],
    '<meta charset="utf-8"><img src="https://elsewhere.test/board.png">',
  );
  await expect(s.locator('img[src^="/images/"]')).toHaveCount(1);
});

test('R-45 the message for a refused file stays while others upload', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Mixed');
  await pasteFiles(editor(s), [
    { name: 'bad.svg', type: 'image/svg+xml', base64: btoa('<svg/>') },
    {
      name: 'good.png',
      type: 'image/png',
      base64: await readFile(boardImage, 'base64'),
    },
  ]);
  await expect(s.locator('img[src^="/images/"]')).toHaveCount(1);
  const alert = page.getByRole('alert').filter({ hasText: 'Upload failed' });
  await expect(alert).toBeVisible();
  await alert.getByRole('button', { name: 'Dismiss' }).click();
  await expect(alert).toHaveCount(0);
});

test('R-42 a section deleted in another tab can be deleted here too', async ({
  context,
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page);
  await addSection(page, 'Doomed');
  const other = await context.newPage();
  await other.goto(url);
  const stale = section(other, 'Doomed');
  await expect(editor(stale)).toBeVisible();
  for (const tab of [page, other]) {
    if (tab === other) {
      await editor(stale).click();
      await other.keyboard.type('Too late');
      await expect(
        other.getByRole('status').filter({ hasText: 'deleted in another tab' }),
      ).toBeVisible();
    }
    await section(tab, 'Doomed')
      .getByRole('button', { name: 'Delete section' })
      .click();
    await tab
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(section(tab, 'Doomed')).toHaveCount(0);
  }
});

test('R-43 selecting the title with the mouse does not collapse', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Week 1');
  await expect(editor(s)).toBeVisible();
  // page.mouse does not scroll, and a press below the window misses the title.
  await s.getByLabel('Section title').scrollIntoViewIfNeeded();
  const title = (await s.getByLabel('Section title').boundingBox())!;
  const date = (await s.locator('time').boundingBox())!;
  await page.mouse.move(title.x + 20, title.y + title.height / 2);
  await page.mouse.down();
  await page.mouse.move(date.x + 10, date.y + date.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(s.getByRole('button', { name: 'Collapse' })).toBeVisible();
  await s.locator('time').click();
  await expect(s.getByRole('button', { name: 'Expand' })).toBeVisible();
});

test('R-47 decklist block', async ({ page }) => {
  await signUp(page);
  await createArticle(page, { deckId: 'TOL-VISERAI-A' });
  const s = await addSection(page, 'New list');
  await addDecklistBlock(s, 'TOL-VISERAI-B');

  const block = s.getByRole('group', { name: 'Decklist Viserai Aggro v2' });
  await expect(block).toBeVisible();
  await expect(block.getByRole('link', { name: /Fabrary/ })).toHaveAttribute(
    'href',
    'https://fabrary.net/decks/TOL-VISERAI-B',
  );
  await expect(
    block.getByRole('heading', { name: 'Equipment and weapons' }),
  ).toBeVisible();
  await expect(block.getByRole('img', { name: 'Nebula Blade' })).toBeVisible();
  for (const pitch of ['Red', 'Yellow', 'Blue']) {
    await expect(block.getByRole('heading', { name: pitch })).toBeVisible();
  }
  await expect(
    block.getByRole('listitem').filter({ hasText: 'Mauvrion Skies' }).first(),
  ).toContainText('3');
  await expect(page.getByText('Current list: Viserai Aggro v2')).toBeVisible();

  await page.reload();
  await expect(
    section(page, 'New list').getByRole('group', {
      name: 'Decklist Viserai Aggro v2',
    }),
  ).toBeVisible();

  const bad = await addSection(page, 'Broken list');
  await insertBlock(bad, 'decklist');
  await bad
    .getByLabel('Fabrary deck URL')
    .fill('https://fabrary.net/decks/TOL-DOES-NOT-EXIST');
  await bad.getByRole('button', { name: 'Add decklist' }).click();
  await expect(bad.getByRole('alert')).toContainText('could not be read');
  await expect(page.getByText('Current list: Viserai Aggro v2')).toBeVisible();
});

test('R-47 a removed decklist comes back with undo', async ({ page }) => {
  await signUp(page);
  await createArticle(page, { deckId: 'TOL-VISERAI-A' });
  const s = await addSection(page, 'Undone');
  await addDecklistBlock(s, 'TOL-VISERAI-B');
  await expect(page.getByText('Current list: Viserai Aggro v2')).toBeVisible();

  const block = s.getByRole('group', { name: 'Decklist Viserai Aggro v2' });
  await block.getByRole('heading', { name: 'Viserai Aggro v2' }).hover();
  await page.getByRole('button', { name: 'Open block menu' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(block).toHaveCount(0);
  await expect(
    page.getByText('Current list: Viserai Arcane Midrange'),
  ).toBeVisible();

  await editor(s).press('Control+z');
  await expect(block.getByRole('img', { name: 'Nebula Blade' })).toBeVisible();
  await expect(page.getByText('Current list: Viserai Aggro v2')).toBeVisible();
});

test('R-47 a reader sees the decklist and no form', async ({
  browser,
  page,
}) => {
  await signUp(page);
  const article = await createArticle(page, { visibility: 'Public' });
  const s = await addSection(page, 'Lists');
  await addDecklistBlock(s, 'TOL-VISERAI-B');
  const empty = await addSection(page, 'Not filled');
  await insertBlock(empty, 'decklist');
  await expect(empty.getByLabel('Fabrary deck URL')).toBeFocused();
  await waitForSaved(page);

  const reader = await userPage(browser);
  await reader.page.goto(article.url);
  await expect(
    section(reader.page, 'Lists').getByRole('group', {
      name: 'Decklist Viserai Aggro v2',
    }),
  ).toBeVisible();
  await expect(section(reader.page, 'Not filled')).toBeVisible();
  await expect(reader.page.getByLabel('Fabrary deck URL')).toHaveCount(0);
  await expect(reader.page.getByLabel('List', { exact: true })).toBeVisible();
});

test('R-47 a decklist copied to another article asks for the deck again', async ({
  page,
  request,
}) => {
  await signUp(page);
  await createArticle(page);
  const from = await addSection(page, 'From');
  await addDecklistBlock(from, 'TOL-VISERAI-B');
  await editor(from).press('Control+a');
  await editor(from).press('Control+a');
  await page.keyboard.press('Control+c');
  await waitForSaved(page);

  const copy = await createArticle(page, { visibility: 'Public' });
  const to = await addSection(page, 'To');
  await editor(to).click();
  await page.keyboard.press('Control+v');
  await expect(to.getByLabel('Fabrary deck URL')).toHaveValue(
    'https://fabrary.net/decks/TOL-VISERAI-B',
  );
  await waitForSaved(page);
  const seen = await (await request.get(copy.url)).text();
  expect(seen).toContain(copy.title);
  expect(seen).not.toContain('TOL-VISERAI-B');

  await to.getByRole('button', { name: 'Add decklist' }).click();
  await expect(
    to.getByRole('group', { name: 'Decklist Viserai Aggro v2' }),
  ).toBeVisible();
});

test('R-48 arrange blocks', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Order');
  const ed = editor(s);
  await ed.click();
  await ed.pressSequentially('Alpha');
  await ed.press('Enter');
  await ed.pressSequentially('Bravo');
  await ed.press('Enter');
  await ed.pressSequentially('Charlie');

  await s.getByText('Charlie').click();
  await page.keyboard.press('Control+Shift+ArrowUp');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Order')).toContainText(
    /Alpha[\s\S]*Charlie[\s\S]*Bravo/,
  );

  const saved = section(page, 'Order');
  await saved.getByText('Alpha').hover();
  await saved.getByRole('button', { name: 'Open block menu' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Order').getByText('Alpha')).toHaveCount(0);
  await expect(section(page, 'Order')).toContainText(/Charlie[\s\S]*Bravo/);
});

test('R-49 autosave', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Autosaved');
  await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);

  await editor(s).click();
  await editor(s).pressSequentially('Typed without saving');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Autosaved')).toContainText(
    'Typed without saving',
  );

  await section(page, 'Autosaved')
    .getByLabel('Section title')
    .fill('Autosaved twice');
  await section(page, 'Autosaved twice').getByLabel('Section title').blur();
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Autosaved twice')).toBeVisible();
});

test('R-49 edits survive leaving the article and going back', async ({
  page,
}) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Back and forth');
  await editor(s).click();
  await editor(s).pressSequentially('Written before leaving');
  await page.getByRole('link', { name: 'Tome of Lotus' }).click();
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
  await page.goBack();
  await expect(section(page, 'Back and forth')).toContainText(
    'Written before leaving',
  );
  await editor(section(page, 'Back and forth')).click();
  await page.keyboard.press('End');
  await page.keyboard.type(', and after');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Back and forth')).toContainText(
    'Written before leaving, and after',
  );
});

test('R-49 an older tab does not overwrite newer text', async ({
  context,
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page);
  await addSection(page, 'Shared');
  const olderTab = await context.newPage();
  await olderTab.goto(url);
  await expect(editor(section(olderTab, 'Shared'))).toBeVisible();

  await editor(section(page, 'Shared')).click();
  await page.keyboard.type('Newer text');
  await waitForSaved(page);

  await editor(section(olderTab, 'Shared')).click();
  await olderTab.keyboard.type('Stale text');
  await expect(
    olderTab.getByRole('status').filter({ hasText: 'Changed in another tab' }),
  ).toBeVisible();
  await page.reload();
  await expect(section(page, 'Shared')).toContainText('Newer text');
  await expect(page.getByText('Stale text')).toHaveCount(0);
});

test('R-49 a failed save is retried and nothing is lost', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Offline');
  await page.route('**/api/sections/*', (route) => route.abort());
  await editor(s).click();
  await page.keyboard.type('Typed while offline');
  await expect(
    page.getByRole('status').filter({ hasText: 'Save failed' }),
  ).toBeVisible();
  await expect(s).toContainText('Typed while offline');

  await page.unroute('**/api/sections/*');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Offline')).toContainText('Typed while offline');
});

test('R-49 closing the page right after typing keeps the text', async ({
  context,
  page,
}) => {
  await signUp(page);
  const { url } = await createArticle(page);
  await editor(await addSection(page, 'Quick exit')).click();
  await page.keyboard.type('Last words');
  await page.close({ runBeforeUnload: true });

  const reopened = await context.newPage();
  await expect(async () => {
    await reopened.goto(url);
    await expect(section(reopened, 'Quick exit')).toContainText('Last words', {
      timeout: 2000,
    });
  }).toPass();
});

test('R-49 reloading right after typing keeps the text', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  await editor(await addSection(page, 'Reloaded')).click();
  await page.keyboard.type('Before the reload');
  await page.reload();
  await expect(section(page, 'Reloaded')).toContainText('Before the reload');

  await editor(section(page, 'Reloaded')).click();
  await page.keyboard.press('End');
  await page.keyboard.type(', and after');
  await waitForSaved(page);
  await page.reload();
  await expect(section(page, 'Reloaded')).toContainText(
    'Before the reload, and after',
  );
});

test('R-49 a failed save still warns on other pages', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Offline');
  await page.route('**/api/sections/*', (route) => route.abort());
  await editor(s).click();
  await page.keyboard.type('Not sent yet');
  await page.getByRole('link', { name: 'Tome of Lotus' }).click();
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Save failed' }),
  ).toBeVisible();

  let question = '';
  page.once('dialog', async (dialog) => {
    question = dialog.message();
    await dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect.poll(() => question).toContain('not saved');
  await expect(page.getByRole('region', { name: 'My articles' })).toBeVisible();

  await page.unroute('**/api/sections/*');
  await waitForSaved(page);
});

test('R-49 says so when the session has ended', async ({ context, page }) => {
  await signUp(page);
  await createArticle(page);
  const s = await addSection(page, 'Signed out');
  await context.clearCookies();
  await editor(s).click();
  await page.keyboard.type('Still here');
  await expect(
    page.getByRole('status').filter({ hasText: 'You are signed out' }),
  ).toBeVisible();
  await expect(s).toContainText('Still here');
});

test('R-41 clearing the title brings the old one back', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  await addSection(page, 'Week 1');
  const title = page.getByLabel('Section title', { exact: true });
  await title.click();
  await title.press('End');
  for (let i = 0; i < 'Week 1'.length; i++) await title.press('Backspace');
  await title.blur();
  await expect(title).toHaveValue('Week 1');
  await waitForSaved(page);
  await page.reload();
  await expect(title).toHaveValue('Week 1');
});

test('R-40 pressing Enter twice adds one section', async ({ page }) => {
  await signUp(page);
  await createArticle(page);
  await page.getByRole('button', { name: 'Add section' }).click();
  const field = page.getByLabel('New section title');
  await field.fill('Once');
  await field.evaluate((input: HTMLInputElement) => {
    input.form!.requestSubmit();
    setTimeout(() => input.form?.requestSubmit(), 5);
  });
  await expect(page.getByRole('button', { name: 'Add section' })).toBeVisible();
  await page.reload();
  await expect(section(page, 'Once')).toHaveCount(1);
});
