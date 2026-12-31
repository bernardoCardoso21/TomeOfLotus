import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { getViewer } from '@/server/viewer';

export default async function SignUpPage() {
  if (await getViewer()) redirect('/');
  return (
    <main className="auth">
      <h1>Tome of Lotus</h1>
      <AuthForm mode="sign-up" />
      <p>
        Already have an account? <Link href="/">Sign in</Link>
      </p>
    </main>
  );
}
