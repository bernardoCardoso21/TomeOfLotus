import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/components/ResetPasswordForm';

export const metadata: Metadata = { referrer: 'no-referrer' };

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  return (
    <main className="auth">
      <h1>Reset password</h1>
      {typeof token === 'string' ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p>
          This link no longer works. Ask for a new one:{' '}
          <Link href="/forgot-password">Forgot password</Link>
        </p>
      )}
    </main>
  );
}
