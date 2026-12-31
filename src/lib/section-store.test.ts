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
    return Response.json({ version });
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
    [404, 'failed'],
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
});
