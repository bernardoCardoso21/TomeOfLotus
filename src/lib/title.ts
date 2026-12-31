export const maxTitleLength = 200;

/** Trimmed, or null when it is blank or too long. */
export function parseTitle(title: string): string | null {
  const trimmed = title.trim();
  return trimmed && trimmed.length <= maxTitleLength ? trimmed : null;
}

/** Longer titles are set smaller, so that they fit beside the hero. */
export function titleSize(title: string): 'large' | 'medium' | 'small' {
  if (title.length <= 32) return 'large';
  return title.length <= 80 ? 'medium' : 'small';
}
