import type { ReactNode } from 'react';
import { SiteHeader, type ListName } from './SiteHeader';

export function ArticleListPage({
  viewer,
  open,
  action,
  children,
}: {
  viewer: { username: string };
  open: ListName;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader viewer={viewer} open={open} />
      <div className="art-strip" />
      <main className="page article-lists">
        <section aria-labelledby="list-name">
          <h1 id="list-name" className="visually-hidden">
            {open}
          </h1>
          {action && <div className="list-action">{action}</div>}
          {children}
        </section>
      </main>
    </>
  );
}
