'use client';

import dynamic from 'next/dynamic';

// The editor and unsaved drafts exist only in the browser.
export const ArticleSettings = dynamic(() => import('./ArticleSettings'), {
  ssr: false,
});

export const EditableSections = dynamic(() => import('./EditableSections'), {
  ssr: false,
});

export const SectionEditor = dynamic(() => import('./SectionEditor'), {
  ssr: false,
});
