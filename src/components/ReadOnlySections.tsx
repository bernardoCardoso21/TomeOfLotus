import type { SectionView } from '@/server/sections';
import { SectionEditor } from './ArticleSections';
import { SectionFrame } from './SectionFrame';

export function ReadOnlySections({ sections }: { sections: SectionView[] }) {
  return (
    <div className="read-only">
      {sections.map((section) => (
        <SectionFrame
          key={section.id}
          name={section.title}
          createdOn={section.createdOn}
          title={<h2>{section.title}</h2>}
        >
          <SectionEditor initialContent={section.content} />
        </SectionFrame>
      ))}
    </div>
  );
}
