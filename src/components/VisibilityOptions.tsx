import { visibilityLabels } from '@/lib/visibility-labels';

export function VisibilityOptions() {
  return Object.entries(visibilityLabels).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}
