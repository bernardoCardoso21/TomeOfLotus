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
          <span>{viewer.username}</span>
          <SignOutButton />
        </div>
      ) : (
        <Link href="/">Sign in</Link>
      )}
    </header>
  );
}
