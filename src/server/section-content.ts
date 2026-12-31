import { uploadedImageId } from '@/lib/own-image-url';

const maxBytes = 1024 * 1024;
const safeProtocols = [
  'http:',
  'https:',
  'ftp:',
  'ftps:',
  'mailto:',
  'tel:',
  'callto:',
  'sms:',
  'cid:',
  'xmpp:',
];

export type Block = { type: string } & Record<string, unknown>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  if (!URL.canParse(value, 'https://relative.invalid')) return true;
  return safeProtocols.includes(
    new URL(value, 'https://relative.invalid').protocol,
  );
}

// Readers open links their author stored, so a stored URL must never run script.
// An unsafe link becomes plain text: refusing it would block saving the whole section.
function withoutUnsafeUrls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.flatMap((item) =>
      isObject(item) && 'href' in item && !isSafeUrl(item.href)
        ? withoutUnsafeUrls(item.content ?? [])
        : [withoutUnsafeUrls(item)],
    );
  }
  if (!isObject(value)) return value;
  // Readers load images, so one from another site would tell it who reads.
  if (value.type === 'image' && isObject(value.props)) {
    const { props, ...rest } = value;
    const url = uploadedImageId(props.url) ? props.url : '';
    return {
      ...(withoutUnsafeUrls(rest) as object),
      props: { ...props, url },
    };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      (key === 'href' || key === 'url') && !isSafeUrl(entry)
        ? ''
        : withoutUnsafeUrls(entry),
    ]),
  );
}

export function parseContent(input: unknown): Block[] | null {
  if (!Array.isArray(input)) return null;
  if (!input.every((b) => isObject(b) && typeof b.type === 'string'))
    return null;
  if (Buffer.byteLength(JSON.stringify(input)) > maxBytes) return null;
  return withoutUnsafeUrls(input) as Block[];
}
