import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="auth">
      <h1>Not found</h1>
      <p>This page does not exist, or you cannot see it.</p>
      <Link href="/">Go to the main page</Link>
    </main>
  );
}
