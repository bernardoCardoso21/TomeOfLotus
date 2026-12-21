export interface Entry {
  id: string;
  date: string;
  subtitle: string | null;
  heading: string;
  body: string;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ENTRY_HEADING = /^(\d{4}-\d{2}-\d{2})(?:\s*\|\s*(.*?))?\s*$/;

function toUtcDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

function mustParse(iso: string): Date {
  const date = toUtcDate(iso);
  if (!date) throw new Error(`Invalid date: ${iso}`);
  return date;
}

export function formatLongDate(iso: string): string {
  const date = mustParse(iso);
  return `${DAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatShortDate(iso: string): string {
  const date = mustParse(iso);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()].slice(0, 3)} ${date.getUTCFullYear()}`;
}

export function lastUpdated(dates: string[]): string | null {
  return dates.reduce<string | null>((max, d) => (max === null || d > max ? d : max), null);
}

export function parseEntries(markdown: string, file: string): Entry[] {
  const entries: { date: string; subtitle: string | null; lines: string[] }[] = [];

  markdown.split(/\r?\n/).forEach((line, index) => {
    const heading = /^##\s+(.*)$/.exec(line);
    if (heading) {
      const match = ENTRY_HEADING.exec(heading[1].trim());
      if (!match) {
        throw new Error(`${file}: line ${index + 1}: entry heading "${line}" must be "## YYYY-MM-DD" or "## YYYY-MM-DD | subtitle"`);
      }
      const [, date, subtitle] = match;
      if (!toUtcDate(date)) throw new Error(`${file}: line ${index + 1}: impossible date ${date}`);
      entries.push({ date, subtitle: subtitle ? subtitle : null, lines: [] });
      return;
    }
    const current = entries.at(-1);
    if (current) {
      current.lines.push(line);
    } else if (line.trim() !== '') {
      throw new Error(`${file}: line ${index + 1}: text before the first dated entry heading`);
    }
  });

  const seen = new Map<string, number>();
  const withIds = entries.map((e, order) => {
    const n = (seen.get(e.date) ?? 0) + 1;
    seen.set(e.date, n);
    return {
      order,
      entry: {
        id: n === 1 ? `entry-${e.date}` : `entry-${e.date}-${n}`,
        date: e.date,
        subtitle: e.subtitle,
        heading: formatLongDate(e.date),
        body: e.lines.join('\n').trim(),
      },
    };
  });

  return withIds
    .sort((a, b) => (a.entry.date === b.entry.date ? a.order - b.order : a.entry.date < b.entry.date ? 1 : -1))
    .map((x) => x.entry);
}
