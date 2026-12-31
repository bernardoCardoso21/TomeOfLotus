'use client';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  type PartialBlock,
} from '@blocknote/core';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/mantine/style.css';
import { useCreateBlockNote } from '@blocknote/react';
import type { SectionView } from '@/server/sections';

const { paragraph, bulletListItem, numberedListItem } = defaultBlockSpecs;

const heading = createHeadingBlockSpec({
  levels: [1, 2, 3],
  allowToggleHeadings: false,
});

const schema = BlockNoteSchema.create({
  blockSpecs: { paragraph, heading, bulletListItem, numberedListItem },
});

type Content = SectionView['content'];

export default function SectionEditor({
  initialContent,
  onChange,
}: {
  initialContent: Content;
  onChange?: (content: Content) => void;
}) {
  const editor = useCreateBlockNote({
    schema,
    initialContent: initialContent.length
      ? (initialContent as PartialBlock<
          typeof schema.blockSchema,
          typeof schema.inlineContentSchema,
          typeof schema.styleSchema
        >[])
      : undefined,
  });
  return (
    <BlockNoteView
      editor={editor}
      editable={onChange !== undefined}
      theme="light"
      onChange={() => onChange?.(editor.document as Content)}
    />
  );
}
