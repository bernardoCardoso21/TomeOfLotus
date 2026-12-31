'use client';

import { createReactBlockSpec } from '@blocknote/react';
import { useEffect, useId, useRef, useState } from 'react';
import { unreadableDeck } from '@/lib/unreadable-deck';
import type { AddDecklistResult, DecklistView } from '@/server/decklists';
import { useDecklists } from './Decklists';

const notAdded = 'The decklist could not be added. Try again.';
const signedOut =
  'The decklist could not be added. Check that you are still signed in.';

const imageSize = { width: 110, height: 154 };

/** Blocks inserted from the menu, whose field takes the cursor once. */
const toFocus = new Set<string>();

export function focusDecklistField(blockId: string) {
  toFocus.add(blockId);
}

function DeckCard({
  name,
  quantity,
  cardId,
}: DecklistView['groups'][number]['cards'][number]) {
  const [hasImage, setHasImage] = useState(cardId !== null);
  return (
    <li>
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- card images come from several outside hosts
        <img
          src={`/api/cards/${encodeURIComponent(cardId!)}/image`}
          alt={name}
          loading="lazy"
          draggable={false}
          {...imageSize}
          onError={() => setHasImage(false)}
        />
      ) : (
        <span className="no-image" style={imageSize} />
      )}
      <span>
        {quantity} × {name}
      </span>
    </li>
  );
}

function Decklist({ list }: { list: DecklistView }) {
  return (
    <div
      role="group"
      aria-label={`Decklist ${list.name}`}
      className="decklist"
      contentEditable={false}
    >
      <div className="decklist-head">
        <h3>{list.name}</h3>
        <a href={list.url} target="_blank" rel="noreferrer">
          Open on Fabrary
        </a>
      </div>
      {list.groups.map(({ title, cards }) => (
        <div key={title}>
          <h4>
            {title}{' '}
            <span className="muted">
              ({cards.reduce((total, card) => total + card.quantity, 0)})
            </span>
          </h4>
          <ul>
            {cards.map((card, index) => (
              <DeckCard key={index} {...card} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function DecklistForm({
  blockId,
  initialUrl,
  add,
  onAdded,
}: {
  blockId: string;
  initialUrl: string;
  add: (url: string) => Promise<AddDecklistResult>;
  onAdded: (list: DecklistView) => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const fieldId = useId();

  useEffect(() => {
    if (toFocus.delete(blockId)) field.current?.focus();
  }, [blockId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setIsAdding(true);
    try {
      const result = await add(url);
      if (result.ok) onAdded(result.list);
      else
        setError(result.reason === 'unreadable' ? unreadableDeck : signedOut);
    } catch {
      setError(notAdded);
    }
    setIsAdding(false);
  }

  return (
    <form
      className="form decklist-form"
      contentEditable={false}
      onSubmit={submit}
    >
      <label htmlFor={fieldId}>Fabrary deck URL</label>
      <div className="actions">
        <input
          id={fieldId}
          ref={field}
          required
          placeholder="https://fabrary.net/decks/…"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button type="submit" disabled={isAdding}>
          Add decklist
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}

/** Holds the list's id; the url is for asking again where that list is unknown. */
export const decklistBlock = createReactBlockSpec(
  {
    type: 'decklist',
    propSchema: { listId: { default: '' }, url: { default: '' } },
    content: 'none',
  },
  {
    render: function DecklistBlock({ block, editor }) {
      const { find, add } = useDecklists();
      const list = find(block.props.listId);
      if (list) return <Decklist list={list} />;
      if (!add) return null;
      return (
        <DecklistForm
          blockId={block.id}
          initialUrl={block.props.url}
          add={add}
          onAdded={({ id, url }) => {
            // The author may have removed the block while the deck was read.
            if (editor.getBlock(block.id))
              editor.updateBlock(block.id, { props: { listId: id, url } });
          }}
        />
      );
    },
    toExternalHTML: ({ block }) => (
      <p>
        <a href={block.props.url}>{block.props.url}</a>
      </p>
    ),
  },
);
