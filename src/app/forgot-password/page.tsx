import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/ForgotPasswordForm';

export default function ForgotPasswordPage() {
  return (
    <main className="auth">
      <h1>Forgot password</h1>
      <ForgotPasswordForm />
      <p>
        <Link href="/">Back to sign in</Link>
      </p>
    </main>
  );
}
