import type { ReactNode } from 'react';
import Link from 'next/link';
import { SiteHeader } from './SiteHeader';

const lists = [
  { url: '/', name: 'My Articles' },
  { url: '/public', name: 'Public Articles' },
  { url: '/friends', name: 'Friend Articles' },
] as const;

export function ArticleListPage({
  viewer,
  open,
  children,
}: {
  viewer: { username: string };
  open: (typeof lists)[number]['name'];
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader viewer={viewer} />
      <nav className="tabs" aria-label="Articles">
        {lists.map(({ url, name }) => (
          <Link
            key={url}
            href={url}
            aria-current={name === open ? 'page' : undefined}
          >
            {name}
          </Link>
        ))}
      </nav>
      <main className="page article-lists">
        <section aria-labelledby="list-name">
          <h1 id="list-name" className="visually-hidden">
            {open}
          </h1>
          {children}
        </section>
      </main>
    </>
  );
}
