import { formatDate } from '@/lib/dates';

export function SectionDate({ date }: { date: string }) {
  return <time dateTime={date}>{formatDate(date)}</time>;
}
