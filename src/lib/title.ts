export const maxTitleLength = 200;

/** Trimmed, or null when it is blank or too long. */
export function parseTitle(title: string): string | null {
  const trimmed = title.trim();
  return trimmed && trimmed.length <= maxTitleLength ? trimmed : null;
}
