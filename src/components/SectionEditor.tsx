'use client';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  type PartialBlock,
} from '@blocknote/core';
import {
  FilePanelExtension,
  filterSuggestionItems,
  insertOrUpdateBlockForSlashMenu,
} from '@blocknote/core/extensions';
import { en } from '@blocknote/core/locales';
import { BlockNoteView } from '@blocknote/mantine';
import '@blocknote/mantine/style.css';
import {
  FilePanelController,
  FormattingToolbar,
  FormattingToolbarController,
  getDefaultReactSlashMenuItems,
  getFormattingToolbarItems,
  SuggestionMenuController,
  UploadTab,
  useComponentsContext,
  useCreateBlockNote,
  type FilePanelProps,
} from '@blocknote/react';
import { useState } from 'react';
import type { CardName } from '@/lib/card-search';
import { ownImageUrl } from '@/lib/own-image-url';
import type { SectionView } from '@/server/sections';
import { cardReference } from './CardReference';
import { decklistBlock, focusDecklistField } from './DecklistBlock';

const { paragraph, bulletListItem, numberedListItem, image } =
  defaultBlockSpecs;

const heading = createHeadingBlockSpec({
  levels: [1, 2, 3],
  allowToggleHeadings: false,
});

// Pasting a web page would otherwise bring in images from any address.
const uploadedImage: typeof image = {
  ...image,
  implementation: {
    ...image.implementation,
    parse(element) {
      const props = image.implementation.parse?.(element);
      const url = ownImageUrl(props?.url, window.location.origin);
      return url ? { ...props, url } : undefined;
    },
  },
};

const schema = BlockNoteSchema.create({
  blockSpecs: {
    paragraph,
    heading,
    bulletListItem,
    numberedListItem,
    image: uploadedImage,
    decklist: decklistBlock(),
  },
  inlineContentSpecs: { ...defaultInlineContentSpecs, cardReference },
});

const uploadError = 'Upload failed. Use a PNG, JPEG, WebP or GIF up to 10 MB.';

const dictionary = {
  ...en,
  file_panel: {
    ...en.file_panel,
    upload: { ...en.file_panel.upload, upload_error: uploadError },
  },
};

type Content = SectionView['content'];

function hasText(html: string): boolean {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  return !!body.textContent?.trim();
}

export default function SectionEditor({
  initialContent,
  onChange,
  upload,
}: {
  initialContent: Content;
  onChange?: (content: Content) => void;
  upload?: (file: File) => Promise<string>;
}) {
  const [dropFailed, setDropFailed] = useState(false);
  const editor = useCreateBlockNote({
    schema,
    dictionary,
    uploadFile: upload && uploadFile,
    initialContent: initialContent.length
      ? (initialContent as PartialBlock<
          typeof schema.blockSchema,
          typeof schema.inlineContentSchema,
          typeof schema.styleSchema
        >[])
      : undefined,
  });

  async function uploadFile(file: File, blockId?: string): Promise<string> {
    try {
      return await upload!(file);
    } catch (error) {
      // The upload panel shows its own errors; a dropped or pasted file has no panel.
      const panelBlockId = editor.getExtension(FilePanelExtension)?.store.state;
      if (panelBlockId !== blockId) setDropFailed(true);
      throw error;
    }
  }

  function takeFiles(
    event: React.SyntheticEvent,
    data: DataTransfer,
    repeatWith: (files: DataTransfer) => Event,
  ) {
    const files = [...data.files];
    if (!files.length) return;
    setDropFailed(false);
    const isImage = (file: File) => file.type.startsWith('image/');
    const html = data.getData('text/html');

    if (html || data.types.includes('text/plain')) {
      // An image copied from a web page comes with an <img> of that site, which
      // BlockNote would take instead of the file.
      if (!html || hasText(html) || !files.some(isImage)) return;
      event.preventDefault();
      event.stopPropagation();
      const onlyFiles = new DataTransfer();
      files.filter(isImage).forEach((file) => onlyFiles.items.add(file));
      event.target.dispatchEvent(repeatWith(onlyFiles));
      return;
    }

    // BlockNote throws on a file it has no block for, and the author would see nothing.
    if (files.every(isImage)) return;
    event.preventDefault();
    event.stopPropagation();
    setDropFailed(true);
  }

  async function findCards(query: string) {
    const response = await fetch(
      `/api/cards?q=${encodeURIComponent(query)}`,
    ).catch(() => null);
    const cards: CardName[] = response?.ok ? await response.json() : [];
    return cards.map(({ id, name }) => ({
      title: name,
      onItemClick: () =>
        editor.insertInlineContent([
          { type: 'cardReference', props: { cardId: id, name } },
          ' ',
        ]),
    }));
  }

  async function findBlocks(query: string) {
    return filterSuggestionItems(
      [
        ...getDefaultReactSlashMenuItems(editor),
        {
          title: 'Decklist',
          subtext: 'Cards of a Fabrary deck, and its record',
          aliases: ['deck', 'fabrary', 'list'],
          group: 'Flesh and Blood',
          onItemClick: () =>
            focusDecklistField(
              insertOrUpdateBlockForSlashMenu(editor, { type: 'decklist' }).id,
            ),
        },
      ],
      query,
    );
  }

  if (!onChange) {
    return <BlockNoteView editor={editor} editable={false} theme="light" />;
  }
  return (
    <div
      onDropCapture={(event) =>
        takeFiles(
          event,
          event.dataTransfer,
          (dataTransfer) =>
            new DragEvent('drop', {
              dataTransfer,
              clientX: event.clientX,
              clientY: event.clientY,
              bubbles: true,
              cancelable: true,
            }),
        )
      }
      onPasteCapture={(event) =>
        takeFiles(
          event,
          event.clipboardData,
          (clipboardData) =>
            new ClipboardEvent('paste', {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
        )
      }
    >
      <BlockNoteView
        editor={editor}
        theme="light"
        filePanel={false}
        formattingToolbar={false}
        slashMenu={false}
        onChange={() => onChange(editor.document as Content)}
      >
        <FilePanelController filePanel={UploadPanel} />
        <FormattingToolbarController formattingToolbar={Toolbar} />
        <SuggestionMenuController triggerCharacter="/" getItems={findBlocks} />
        <SuggestionMenuController triggerCharacter="[[" getItems={findCards} />
      </BlockNoteView>
      {dropFailed && (
        <p role="alert" className="error">
          {uploadError}{' '}
          <button
            type="button"
            className="quiet"
            onClick={() => setDropFailed(false)}
          >
            Dismiss
          </button>
        </p>
      )}
    </div>
  );
}

function UploadPanel({ blockId }: FilePanelProps) {
  const Components = useComponentsContext()!;
  const [loading, setLoading] = useState(false);
  const { title } = dictionary.file_panel.upload;
  return (
    <Components.FilePanel.Root
      className="bn-panel"
      defaultOpenTab={title}
      openTab={title}
      setOpenTab={() => {}}
      tabs={[
        {
          name: title,
          tabPanel: <UploadTab blockId={blockId} setLoading={setLoading} />,
        },
      ]}
      loading={loading}
    />
  );
}

function Toolbar() {
  return (
    <FormattingToolbar>
      {/* "Replace image" opens BlockNote's own panel, which takes any web address. */}
      {getFormattingToolbarItems().filter(
        (item) => item.key !== 'replaceFileButton',
      )}
    </FormattingToolbar>
  );
}
