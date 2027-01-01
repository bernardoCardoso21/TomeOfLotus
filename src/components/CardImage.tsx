'use client';

import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';

/** The only way a page shows a card image. */
export function CardImage({
  cardId,
  alt,
  side = 'front',
  fallback = null,
  onError,
  ...img
}: {
  cardId: string;
  alt: string;
  side?: 'front' | 'back';
  fallback?: ReactNode;
  onError?: () => void;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, 'onError'>) {
  const src = `/api/cards/${encodeURIComponent(cardId)}/image${
    side === 'back' ? '?side=back' : ''
  }`;
  const [failedSrc, setFailedSrc] = useState<string>();
  if (failedSrc === src) return fallback;
  const fail = () => {
    setFailedSrc(src);
    onError?.();
  };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- redirects to Card Vault
    <img
      {...img}
      alt={alt}
      src={src}
      // A server-rendered image can fail before React listens for the error.
      ref={(element) => {
        if (element?.complete && element.naturalWidth === 0) fail();
      }}
      onError={fail}
    />
  );
}
