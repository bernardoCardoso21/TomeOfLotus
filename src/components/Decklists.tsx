'use client';

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { addDecklistAction } from '@/app/actions/decklists';
import { browserStores } from '@/lib/browser-stores';
import type { AddDecklistResult, DecklistView } from '@/server/decklists';

type Decklists = {
  find: (id: string) => DecklistView | undefined;
  add?: (url: string) => Promise<AddDecklistResult>;
};

const DecklistsContext = createContext<Decklists>({ find: () => undefined });

export const useDecklists = () => useContext(DecklistsContext);

/** With an article id, lists can be added to that article. */
export function DecklistsProvider({
  lists,
  articleId,
  children,
}: {
  lists: DecklistView[];
  articleId?: string;
  children: ReactNode;
}) {
  // A list added here is shown before the page is refreshed with it.
  const [added, setAdded] = useState<DecklistView[]>([]);
  const value = useMemo<Decklists>(
    () => ({
      find: (id) => [...lists, ...added].find((list) => list.id === id),
      add: articleId
        ? async (url) => {
            const result = await browserStores.track(
              addDecklistAction(articleId, url),
            );
            if (result.ok) setAdded((before) => [...before, result.list]);
            return result;
          }
        : undefined,
    }),
    [lists, added, articleId],
  );
  return <DecklistsContext value={value}>{children}</DecklistsContext>;
}
