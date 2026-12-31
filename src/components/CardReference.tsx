'use client';

import { createReactInlineContentSpec } from '@blocknote/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { hoverPosition } from '@/lib/hover-position';

const imageSize = { width: 250, height: 349 };

function CardReference({
  cardId,
  name,
  isFocusable,
}: {
  cardId: string;
  name: string;
  isFocusable: boolean;
}) {
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const [hasImage, setHasImage] = useState(true);
  const isOpen = position !== undefined;
  const hide = () => setPosition(undefined);

  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [isOpen]);

  function show(event: React.SyntheticEvent<HTMLElement>) {
    setPosition(
      hoverPosition(event.currentTarget.getBoundingClientRect(), imageSize, {
        width: window.innerWidth,
        height: window.innerHeight,
      }),
    );
  }

  return (
    <span
      className="card-reference"
      tabIndex={isFocusable ? 0 : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {name}
      {position &&
        hasImage &&
        createPortal(
          // eslint-disable-next-line @next/next/no-img-element -- card images come from several outside hosts
          <img
            className="card-image"
            src={`/api/cards/${encodeURIComponent(cardId)}/image`}
            alt={name}
            {...imageSize}
            style={position}
            onError={() => setHasImage(false)}
          />,
          document.body,
        )}
    </span>
  );
}

/** Holds the card's id, never an image address, which could point at any site. */
export const cardReference = createReactInlineContentSpec(
  {
    type: 'cardReference',
    propSchema: { cardId: { default: '' }, name: { default: '' } },
    content: 'none',
  },
  {
    render: ({ inlineContent, editor }) => (
      <CardReference
        {...inlineContent.props}
        // While writing, focus belongs to the editor, or typing would stop.
        isFocusable={!editor.isEditable}
      />
    ),
    toExternalHTML: ({ inlineContent }) => (
      <span>{inlineContent.props.name}</span>
    ),
  },
);
