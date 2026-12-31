import { isUuid } from './uuid';

/** The id in '/images/<id>', or null for any other address. */
export function uploadedImageId(url: unknown): string | null {
  if (typeof url !== 'string' || !url.startsWith('/images/')) return null;
  const id = url.slice('/images/'.length);
  return isUuid(id) ? id : null;
}

/** The path of an image uploaded here, or null for any other address. */
export function ownImageUrl(
  url: string | undefined,
  origin: string,
): string | null {
  if (!url || !URL.canParse(url, origin)) return null;
  const { origin: from, pathname } = new URL(url, origin);
  return from === origin && uploadedImageId(pathname) ? pathname : null;
}
