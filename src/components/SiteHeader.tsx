import Link from 'next/link';
import { SignOutButton } from './SignOutButton';

export function SiteHeader({
  viewer,
}: {
  viewer: { username: string } | null;
}) {
  return (
    <header className="site-header">
      <Link href="/" className="wordmark">
        Tome of Lotus
      </Link>
      {viewer ? (
        <div className="account">
          <Link href={`/u/${viewer.username}`}>{viewer.username}</Link>
          <Link href="/settings">Settings</Link>
          <SignOutButton />
        </div>
      ) : (
        <Link href="/">Sign in</Link>
      )}
    </header>
  );
}
