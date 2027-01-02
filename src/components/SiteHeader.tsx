import Link from 'next/link';
import { SignOutButton } from './SignOutButton';

const lists = [
  { url: '/', name: 'My Articles' },
  { url: '/public', name: 'Public Articles' },
  { url: '/friends', name: 'Friend Articles' },
] as const;

export type ListName = (typeof lists)[number]['name'];

export function SiteHeader({
  viewer,
  open,
}: {
  viewer: { username: string } | null;
  open?: ListName;
}) {
  return (
    <header className="site-header">
      <Link href="/" prefetch={false} className="wordmark">
        Tome of Lotus
      </Link>
      {viewer ? (
        <div className="header-links">
          <nav className="list-links" aria-label="Articles">
            {lists.map(({ url, name }) => (
              <Link
                key={url}
                href={url}
                prefetch={false}
                aria-current={name === open ? 'page' : undefined}
              >
                {name}
              </Link>
            ))}
          </nav>
          <div className="account">
            <Link
              href={`/u/${viewer.username}`}
              prefetch={false}
              className="account-name"
            >
              {viewer.username}
            </Link>
            <Link href="/settings" prefetch={false}>
              Settings
            </Link>
            <SignOutButton />
          </div>
        </div>
      ) : (
        <Link href="/">Sign in</Link>
      )}
    </header>
  );
}
