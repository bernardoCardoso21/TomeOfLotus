import type { SectionView } from '@/server/sections';
import { SectionEditor } from './ArticleSections';
import { SectionDate } from './SectionDate';

export function ReadOnlySections({ sections }: { sections: SectionView[] }) {
  return sections.map((section) => (
    <section
      key={section.id}
      aria-label={section.title}
      className="section read-only"
    >
      <header>
        <h2>{section.title}</h2>
        <SectionDate date={section.createdOn} />
      </header>
      <SectionEditor initialContent={section.content} />
    </section>
  ));
}
