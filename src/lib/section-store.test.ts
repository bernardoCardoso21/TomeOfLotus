import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SectionView } from '@/server/sections';
import { createSectionStores } from './section-store';

const block = (text: string) => ({ type: 'paragraph', content: text });
const fromServer: SectionView = {
  id: 's1',
  title: 'Week 1',
  createdOn: '2026-12-30',
  content: [],
  version: 1,
};

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function setup(storage = memoryStorage()) {
  let version = fromServer.version;
  let status = 200;
  const requests: {
    url: string;
    body: Record<string, unknown>;
    keepalive?: boolean;
  }[] = [];
  const stores = createSectionStores(async (url, init) => {
    requests.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      keepalive: init?.keepalive,
    });
    if (status === 0) throw new TypeError('network');
    if (status !== 200) return Response.json({}, { status });
    version += 1;
    return Response.json({
      version,
      settingsUpdatedAt: new Date(version * 1000),
    });
  }, storage);
  return {
    stores,
    storage,
    storeFor: stores.storeFor,
    requests,
    respondWith: (next: number) => (status = next),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('section stores', () => {
  test('each save carries the version returned by the one before', async () => {
    const { storeFor, requests } = setup();
    const store = storeFor(fromServer);
    store.change({ title: 'A' });
    await vi.advanceTimersByTimeAsync(800);
    store.change({ content: [block('x')] });
    await vi.advanceTimersByTimeAsync(800);
    expect(requests).toMatchObject([
      { url: '/api/sections/s1', body: { title: 'A', version: 1 } },
      { body: { content: [block('x')], version: 2 } },
    ]);
    expect(store.state()).toBe('saved');
  });

  test('coming back with an old copy of the page shows the newer text', async () => {
    const { storeFor } = setup();
    storeFor(fromServer).change({ content: [block('x')] });
    expect(storeFor(fromServer).section().content).toEqual([block('x')]);
    await vi.advanceTimersByTimeAsync(800);
    expect(storeFor(fromServer).section()).toMatchObject({
      content: [block('x')],
      version: 2,
    });
  });

  test('a newer copy from the server replaces a store with nothing to save', async () => {
    const { storeFor } = setup();
    storeFor(fromServer);
    const newer = { ...fromServer, title: 'From another tab', version: 5 };
    expect(storeFor(newer).section().title).toBe('From another tab');
  });

  test('a newer copy from the server does not discard unsaved text', () => {
    const { storeFor } = setup();
    storeFor(fromServer).change({ title: 'Unsaved' });
    expect(storeFor({ ...fromServer, version: 5 }).section().title).toBe(
      'Unsaved',
    );
  });

  test.each([
    [0, 'failed'],
    [404, 'deleted'],
    [401, 'signed-out'],
    [400, 'refused'],
    [500, 'failed'],
    [409, 'conflict'],
  ] as const)('response %i means %s', async (status, state) => {
    const { storeFor, respondWith } = setup();
    respondWith(status);
    const store = storeFor(fromServer);
    store.change({ title: 'A' });
    await vi.advanceTimersByTimeAsync(800);
    expect(store.state()).toBe(state);
    expect(store.isSafeToLeave()).toBe(false);
  });

  test('sends large text without keepalive, which browsers would refuse', () => {
    const { storeFor, requests } = setup();
    const store = storeFor(fromServer);
    store.change({ content: [block('é'.repeat(40_000))] });
    expect(store.isSafeToLeave()).toBe(false);
    store.flush();
    expect(requests[0].keepalive).toBe(false);
  });

  test('sends normal text with keepalive, so closing the tab does not cancel it', () => {
    const { storeFor, requests } = setup();
    const store = storeFor(fromServer);
    store.change({ title: 'A' });
    expect(store.isSafeToLeave()).toBe(true);
    store.flush();
    expect(requests[0].keepalive).toBe(true);
  });

  test('tells listeners about changes until they unsubscribe', () => {
    const { stores, storeFor } = setup();
    const store = storeFor(fromServer);
    const listener = vi.fn();
    const unsubscribe = stores.subscribe(listener);
    store.change({ title: 'A' });
    expect(listener).toHaveBeenCalled();
    listener.mockClear();
    unsubscribe();
    store.change({ title: 'B' });
    expect(listener).not.toHaveBeenCalled();
  });

  test('a reload right after typing brings the text back and saves it', async () => {
    const first = setup();
    first.storeFor(fromServer).change({ title: 'Typed' });
    first.stores.persist();

    const reloaded = setup(first.storage);
    const store = reloaded.storeFor(fromServer);
    expect(store.section().title).toBe('Typed');
    await vi.advanceTimersByTimeAsync(0);
    expect(reloaded.requests).toMatchObject([
      { body: { title: 'Typed', version: 1 } },
    ]);
    expect(store.state()).toBe('saved');
  });

  test('after a reload it is still the same writer, so its own save is no conflict', async () => {
    const first = setup();
    first.storeFor(fromServer).change({ title: 'Typed' });
    first.stores.flush();
    first.stores.persist();

    const reloaded = setup(first.storage);
    reloaded.storeFor({ ...fromServer, title: 'Typed', version: 2 });
    await vi.advanceTimersByTimeAsync(0);
    expect(reloaded.requests[0].body.writer).toBe(
      first.requests[0].body.writer,
    );
    expect(reloaded.requests[0].body.version).toBe(1);
  });

  test('a reload with everything saved restores nothing', async () => {
    const first = setup();
    const store = first.storeFor(fromServer);
    store.change({ title: 'Typed' });
    first.stores.persist();
    await vi.advanceTimersByTimeAsync(800);
    first.stores.persist();

    const reloaded = setup(first.storage);
    const other = { ...fromServer, title: 'Later', version: 9 };
    expect(reloaded.storeFor(other).section().title).toBe('Later');
  });

  test('different tabs are different writers', async () => {
    const [a, b] = [setup(), setup()];
    for (const tab of [a, b]) {
      tab.storeFor(fromServer).change({ title: 'A' });
      tab.stores.flush();
    }
    expect(a.requests[0].body.writer).not.toBe(b.requests[0].body.writer);
  });

  test('reports the worst state of all sections', async () => {
    const { stores, storeFor, respondWith } = setup();
    expect(stores.state()).toBe('idle');
    storeFor(fromServer).change({ title: 'A' });
    await vi.advanceTimersByTimeAsync(800);
    expect(stores.state()).toBe('saved');
    respondWith(0);
    storeFor({ ...fromServer, id: 's2' }).change({ title: 'B' });
    await vi.advanceTimersByTimeAsync(800);
    expect(stores.state()).toBe('failed');
    expect(stores.isSafeToLeave()).toBe(false);
  });

  test('settle saves everything and says whether it worked', async () => {
    const { stores, storeFor, respondWith } = setup();
    expect(await stores.settle()).toBe(true);
    storeFor(fromServer).change({ title: 'A' });
    expect(await stores.settle()).toBe(true);
    respondWith(0);
    storeFor(fromServer).change({ title: 'B' });
    expect(await stores.settle()).toBe(false);
  });

  test('clear forgets unsaved text, for leaving on purpose', () => {
    const { stores, storeFor } = setup();
    storeFor(fromServer).change({ title: 'A' });
    stores.clear();
    expect(stores.isSafeToLeave()).toBe(true);
    expect(storeFor(fromServer).section().title).toBe('Week 1');
  });

  test('remove drops the unsaved text of a deleted section', async () => {
    const { stores, storage, storeFor, requests } = setup();
    const listener = vi.fn();
    storeFor(fromServer).change({ title: 'A' });
    stores.persist();
    stores.subscribe(listener);
    stores.remove('s1');
    expect(listener).toHaveBeenCalled();
    expect(stores.state()).toBe('idle');
    expect(stores.isSafeToLeave()).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(requests).toHaveLength(0);
    stores.persist();
    expect(storage.getItem('unsaved-section:s1')).toBeNull();
  });

  test('tracked work counts as saving until it ends', async () => {
    const { stores } = setup();
    const listener = vi.fn();
    stores.subscribe(listener);
    let finish: (value: string) => void = () => {};
    const work = stores.track(new Promise<string>((r) => (finish = r)));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(stores.state()).toBe('saving');
    expect(stores.isSafeToLeave()).toBe(false);

    finish('done');
    expect(await work).toBe('done');
    await vi.advanceTimersByTimeAsync(0);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(stores.state()).toBe('idle');
    expect(stores.isSafeToLeave()).toBe(true);
  });

  test('tracked work that fails stops counting too', async () => {
    const { stores } = setup();
    await expect(
      stores.track(Promise.reject(new Error('refused'))),
    ).rejects.toThrow('refused');
    await vi.advanceTimersByTimeAsync(0);
    expect(stores.state()).toBe('idle');
    expect(stores.isSafeToLeave()).toBe(true);
  });

  test('settle waits for tracked work and for the change it leads to', async () => {
    const { stores, storeFor, requests } = setup();
    const store = storeFor(fromServer);
    let finish = () => {};
    const work = stores.track(new Promise<void>((r) => (finish = r)));
    void work.then(() => store.change({ content: [block('image')] }));
    const settled = vi.fn();
    void stores.settle().then(settled);
    await vi.advanceTimersByTimeAsync(1000);
    expect(settled).not.toHaveBeenCalled();
    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(settled).toHaveBeenCalledWith(true);
    expect(requests).toHaveLength(1);
  });

  test('settle says so when tracked work takes too long', async () => {
    const { stores } = setup();
    void stores.track(new Promise(() => {}));
    const settled = vi.fn();
    void stores.settle().then(settled);
    await vi.advanceTimersByTimeAsync(5000);
    expect(settled).toHaveBeenCalledWith(false);
  });
});

describe('lists in the content', () => {
  const a = '0b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';
  const b = '1b0e3c9e-5f0a-4a52-9a54-0d6a3f3c1a11';
  const list = (listId: string) => ({ type: 'decklist', props: { listId } });

  function setupLists() {
    const made = setup();
    const listener = vi.fn();
    made.stores.subscribeToPageChanges(listener);
    return { ...made, listener };
  }

  test.each([
    ['added', [list(a)], [list(a), list(b)]],
    ['removed', [list(a)], []],
    ['moved', [list(a), list(b)], [list(b), list(a)]],
  ])(
    'tells once when a list was %s, after it is saved',
    async (_, before, after) => {
      const { storeFor, listener } = setupLists();
      const store = storeFor({ ...fromServer, content: before });
      store.change({ content: after });
      expect(listener).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(800);
      expect(listener).toHaveBeenCalledTimes(1);
      store.change({ content: [...after, block('more')] });
      await vi.advanceTimersByTimeAsync(800);
      expect(listener).toHaveBeenCalledTimes(1);
    },
  );

  test('says nothing about a change of text or title', async () => {
    const { storeFor, listener } = setupLists();
    const store = storeFor({ ...fromServer, content: [list(a)] });
    store.change({ title: 'A' });
    await vi.advanceTimersByTimeAsync(800);
    store.change({ content: [block('x'), list(a)] });
    await vi.advanceTimersByTimeAsync(800);
    expect(listener).not.toHaveBeenCalled();
  });

  test('waits for a failed save to succeed', async () => {
    const { storeFor, listener, respondWith } = setupLists();
    respondWith(500);
    storeFor(fromServer).change({ content: [list(a)] });
    await vi.advanceTimersByTimeAsync(800);
    expect(listener).not.toHaveBeenCalled();
    respondWith(200);
    await vi.advanceTimersByTimeAsync(3000);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('tells about a list that was still unsaved at a reload', async () => {
    const before = setup();
    before.storeFor(fromServer).change({ content: [list(a)] });
    before.stores.persist();

    const { stores } = setup(before.storage);
    const listener = vi.fn();
    stores.subscribeToPageChanges(listener);
    stores.storeFor(fromServer);
    await vi.advanceTimersByTimeAsync(800);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('article settings', () => {
  const page = {
    id: 'a1',
    title: 'Old',
    visibility: 'private' as const,
    heroSide: 'front' as const,
    settingsUpdatedAt: new Date(1000),
  };

  test('are saved to the article, and show in the state', async () => {
    const { stores, requests } = setup();
    const store = stores.articleStoreFor(page);
    store.change({ title: 'Renamed' });
    expect(stores.state()).toBe('saving');
    expect(stores.isSafeToLeave()).toBe(true);
    store.change({ visibility: 'private' });
    store.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(requests).toEqual([
      {
        url: '/api/articles/a1',
        body: { title: 'Renamed', visibility: 'private' },
        keepalive: true,
      },
    ]);
    expect(stores.state()).toBe('saved');
    expect(store.unsent()).toBeNull();
  });

  test('tell that the page changed, once they are saved', async () => {
    const { stores, respondWith } = setup();
    const listener = vi.fn();
    stores.subscribeToPageChanges(listener);
    respondWith(500);
    stores.articleStoreFor(page).change({ title: 'Renamed' });
    await vi.advanceTimersByTimeAsync(800);
    expect(stores.state()).toBe('failed');
    expect(listener).not.toHaveBeenCalled();
    respondWith(200);
    await vi.advanceTimersByTimeAsync(3000);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('not yet sent are kept for the page after a reload', async () => {
    const before = setup();
    before.stores.articleStoreFor(page).change({ title: 'Renamed' });
    before.stores.persist();

    const { stores, requests } = setup(before.storage);
    const store = stores.articleStoreFor(page);
    expect(store.unsent()).toEqual({ title: 'Renamed' });
    expect(stores.articleStoreFor(page)).toBe(store);
    await vi.advanceTimersByTimeAsync(0);
    expect(requests).toMatchObject([{ body: { title: 'Renamed' } }]);
    expect(setup(before.storage).stores.articleStoreFor(page).unsent()).toBe(
      null,
    );
  });

  test('show over a page read before they were saved, not over a newer one', async () => {
    const { stores } = setup();
    const store = stores.articleStoreFor(page);
    store.change({ title: 'Renamed' });
    expect(store.settings(page)).toMatchObject({ title: 'Renamed' });
    await vi.advanceTimersByTimeAsync(800);
    expect(store.unsent()).toBeNull();
    expect(store.settings(page)).toEqual({
      title: 'Renamed',
      visibility: 'private',
      heroSide: 'front',
    });

    const newer = {
      ...page,
      title: 'Other tab',
      settingsUpdatedAt: new Date(3000),
    };
    expect(store.settings(newer)).toMatchObject({ title: 'Other tab' });
    store.change({ visibility: 'public' });
    expect(store.settings(newer)).toEqual({
      title: 'Other tab',
      visibility: 'public',
      heroSide: 'front',
    });
  });

  test('kept from before a later save elsewhere are not sent', async () => {
    const before = setup();
    before.stores.articleStoreFor(page).change({ visibility: 'public' });
    before.stores.persist();

    // Saved as public by the closing page, then made private again elsewhere.
    const later = { ...page, settingsUpdatedAt: new Date(5000) };
    const { stores, requests } = setup(before.storage);
    const store = stores.articleStoreFor(later);
    await vi.advanceTimersByTimeAsync(5000);
    expect(requests).toEqual([]);
    expect(store.settings(later).visibility).toBe('private');
  });

  test('changed after a save are kept, although the page was older', async () => {
    const before = setup();
    const first = before.stores.articleStoreFor(page);
    first.change({ title: 'One' });
    await vi.advanceTimersByTimeAsync(800);
    first.change({ title: 'Two' });
    before.stores.persist();

    const { stores } = setup(before.storage);
    const reloaded = { ...page, settingsUpdatedAt: new Date(2000) };
    expect(stores.articleStoreFor(reloaded).unsent()).toEqual({ title: 'Two' });
  });

  test('are waited for by settle, and dropped by clear', async () => {
    const { stores, storage } = setup();
    stores.articleStoreFor(page).change({ title: 'Renamed' });
    stores.persist();
    const settled = stores.settle();
    await vi.advanceTimersByTimeAsync(0);
    expect(await settled).toBe(true);

    stores.clear();
    expect(setup(storage).stores.articleStoreFor(page).unsent()).toBeNull();
  });
});
