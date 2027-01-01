import type { ArticleSettings } from '@/server/articles';
import type { SectionView } from '@/server/sections';
import { createAutosaver, type SaveOutcome, type SaveState } from './autosave';
import { listIdsIn } from './list-ids';

// Browsers refuse keepalive requests over 64 KB.
const maxKeepaliveBytes = 60 * 1024;
const settleTimeoutMs = 5000;

type Content = Pick<SectionView, 'title' | 'content'>;
type Unsent = { patch: Partial<Content>; version: number; writer: string };
type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const outcomes: Record<number, SaveOutcome> = {
  400: 'refused',
  401: 'signed-out',
  404: 'deleted',
  409: 'conflict',
};

const severity: SaveState[] = [
  'idle',
  'saved',
  'saving',
  'failed',
  'signed-out',
  'refused',
  'conflict',
  'deleted',
];

function fitsKeepalive(body: string): boolean {
  return new TextEncoder().encode(body).length <= maxKeepaliveBytes;
}

function draftKey(sectionId: string): string {
  return `unsaved-section:${sectionId}`;
}

function settingsKey(articleId: string): string {
  return `unsaved-article:${articleId}`;
}

type ArticleFromServer = ArticleSettings & {
  id: string;
  settingsUpdatedAt: Date;
};
type UnsentSettings = { patch: Partial<ArticleSettings>; knownAt: number };

/** Two tabs do not conflict: the last to save a title or visibility wins. */
function createArticleStore(
  { id, settingsUpdatedAt }: ArticleFromServer,
  request: typeof fetch,
  onState: () => void,
  onSaved: () => void,
  unsent?: Partial<ArticleSettings>,
) {
  let state: SaveState = unsent ? 'saving' : 'idle';
  let saved: Partial<ArticleSettings> = {};
  let knownAt = settingsUpdatedAt.getTime();
  const saver = createAutosaver<ArticleSettings>({
    unsent,
    async save(patch) {
      try {
        const response = await request(`/api/articles/${id}`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch),
          keepalive: true,
        });
        if (!response.ok) return outcomes[response.status] ?? 'failed';
        const { settingsUpdatedAt } = await response.json();
        saved = { ...saved, ...patch };
        knownAt = new Date(settingsUpdatedAt).getTime();
        onSaved();
        return 'saved';
      } catch {
        return 'failed';
      }
    },
    onState(next) {
      state = next;
      onState();
    },
  });
  return {
    state: () => state,
    /** What to show; the page can have been read before the last save landed. */
    settings(fromServer: ArticleFromServer): ArticleSettings {
      const isBehind = fromServer.settingsUpdatedAt.getTime() < knownAt;
      const { title, visibility, heroSide } = fromServer;
      return {
        title,
        visibility,
        heroSide,
        ...(isBehind && saved),
        ...saver.unsaved(),
      };
    },
    change: saver.change,
    flush: saver.flush,
    unsent: saver.unsaved,
    draft(): UnsentSettings | null {
      const patch = saver.unsaved();
      return patch && { patch, knownAt };
    },
    isSafeToLeave: () => !saver.unsaved() || saver.canFlushNow(),
  };
}

export type ArticleStore = ReturnType<typeof createArticleStore>;

function createSectionStore(
  initial: SectionView,
  writer: string,
  request: typeof fetch,
  onState: () => void,
  onListsSaved: () => void,
  unsent?: Partial<Content>,
) {
  let section = { ...initial, ...unsent };
  let savedLists = listIdsIn(initial.content).join();
  let state: SaveState = unsent ? 'saving' : 'idle';

  const saver = createAutosaver<Content>({
    unsent,
    async save(patch) {
      const body = JSON.stringify({
        ...patch,
        version: section.version,
        writer,
      });
      try {
        const response = await request(`/api/sections/${section.id}`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body,
          keepalive: fitsKeepalive(body),
        });
        if (!response.ok) return outcomes[response.status] ?? 'failed';
        const { version } = await response.json();
        section = { ...section, version };
        const lists = patch.content && listIdsIn(patch.content).join();
        if (lists !== undefined && lists !== savedLists) {
          savedLists = lists;
          onListsSaved();
        }
        return 'saved';
      } catch {
        return 'failed';
      }
    },
    onState(next) {
      state = next;
      onState();
    },
  });

  return {
    // Changes when a newer server copy replaces the store, so the editor remounts.
    key: `${initial.id}:${initial.version}`,
    section: () => section,
    state: () => state,
    change(patch: Partial<Content>) {
      section = { ...section, ...patch };
      saver.change(patch);
    },
    flush: saver.flush,
    stop: saver.stop,
    unsent(): Unsent | null {
      const patch = saver.unsaved();
      return patch && { patch, version: section.version, writer };
    },
    isSafeToLeave() {
      const patch = saver.unsaved();
      if (!patch) return true;
      return saver.canFlushNow() && fitsKeepalive(JSON.stringify(patch));
    },
  };
}

export type SectionStore = ReturnType<typeof createSectionStore>;

/**
 * Stores outlive navigation: going back restores Next's cached page, whose
 * text and version are older than what was typed since.
 */
export function createSectionStores(
  request: typeof fetch,
  storage: DraftStorage,
) {
  const stores = new Map<string, SectionStore>();
  const articleStores = new Map<string, ArticleStore>();
  const listeners = new Set<() => void>();
  const pageListeners = new Set<() => void>();
  let tracked = 0;
  const tabWriter = crypto.randomUUID();
  const all = () => [...stores.values(), ...articleStores.values()];
  const notify = () => listeners.forEach((listener) => listener());
  const notifyPage = () => pageListeners.forEach((listener) => listener());

  function takeUnsent<T>(key: string): T | null {
    const saved = storage.getItem(key);
    storage.removeItem(key);
    return saved ? JSON.parse(saved) : null;
  }

  function keepUnsent(key: string, unsent: object | null) {
    if (unsent) storage.setItem(key, JSON.stringify(unsent));
    else storage.removeItem(key);
  }

  const registry = {
    storeFor(fromServer: SectionView): SectionStore {
      const existing = stores.get(fromServer.id);
      if (
        existing &&
        (existing.unsent() || existing.section().version >= fromServer.version)
      ) {
        return existing;
      }
      const unsent = takeUnsent<Unsent>(draftKey(fromServer.id));
      const store = createSectionStore(
        unsent ? { ...fromServer, version: unsent.version } : fromServer,
        unsent?.writer ?? tabWriter,
        request,
        notify,
        notifyPage,
        unsent?.patch,
      );
      stores.set(fromServer.id, store);
      // Later, because this runs while React renders and sending notifies listeners.
      if (unsent) setTimeout(store.flush, 0);
      return store;
    },
    articleStoreFor(fromServer: ArticleFromServer): ArticleStore {
      const existing = articleStores.get(fromServer.id);
      if (existing) return existing;
      const draft = takeUnsent<UnsentSettings>(settingsKey(fromServer.id));
      // A later save, here or elsewhere, must not be undone by an old draft.
      const isCurrent =
        draft && draft.knownAt >= fromServer.settingsUpdatedAt.getTime();
      const store = createArticleStore(
        fromServer,
        request,
        notify,
        notifyPage,
        isCurrent ? draft.patch : undefined,
      );
      articleStores.set(fromServer.id, store);
      if (isCurrent) setTimeout(store.flush, 0);
      return store;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /**
     * Calls back after a save that leaves the page's data behind: of the
     * article's settings, or of which lists a section has, or their order.
     */
    subscribeToPageChanges(listener: () => void) {
      pageListeners.add(listener);
      return () => {
        pageListeners.delete(listener);
      };
    },
    state(): SaveState {
      return all()
        .map((store) => store.state())
        .reduce<SaveState>(
          (worst, next) =>
            severity.indexOf(next) > severity.indexOf(worst) ? next : worst,
          tracked ? 'saving' : 'idle',
        );
    },
    flush() {
      all().forEach((store) => store.flush());
    },
    isSafeToLeave: () =>
      !tracked && all().every((store) => store.isSafeToLeave()),
    /** Counts work that will change a section, such as an upload, as saving. */
    track<T>(work: Promise<T>): Promise<T> {
      tracked += 1;
      notify();
      const end = () => {
        tracked -= 1;
        notify();
      };
      // Later, so the change the work leads to is made first.
      const endLater = () => setTimeout(end, 0);
      work.then(endLater, endLater);
      return work;
    },
    /** Keeps unsaved text for a reload, which can read the section before the last save lands. */
    persist() {
      for (const [id, store] of stores)
        keepUnsent(draftKey(id), store.unsent());
      for (const [id, store] of articleStores)
        keepUnsent(settingsKey(id), store.draft());
    },
    /** Saves everything now; resolves to whether nothing is left unsaved. */
    settle(): Promise<boolean> {
      registry.flush();
      return new Promise((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          unsubscribe();
          resolve(!tracked && all().every((store) => !store.unsent()));
        };
        const check = () => {
          if (!tracked && all().every((store) => store.state() !== 'saving'))
            finish();
        };
        const timer = setTimeout(finish, settleTimeoutMs);
        const unsubscribe = registry.subscribe(check);
        check();
      });
    },
    /** For a deleted section: its unsaved text is dropped, not sent. */
    remove(sectionId: string) {
      stores.get(sectionId)?.stop();
      stores.delete(sectionId);
      storage.removeItem(draftKey(sectionId));
      notify();
    },
    clear() {
      for (const id of stores.keys()) storage.removeItem(draftKey(id));
      for (const id of articleStores.keys())
        storage.removeItem(settingsKey(id));
      stores.clear();
      articleStores.clear();
    },
  };
  return registry;
}
