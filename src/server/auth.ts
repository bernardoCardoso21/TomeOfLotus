import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { username } from 'better-auth/plugins';
import { and, eq, like } from 'drizzle-orm';
import { after } from 'next/server';
import { db } from '@/db/client';
import * as schema from '@/db/schema';
import { sendMail } from './mail';

export const auth = betterAuth({
  baseURL: process.env.APP_URL,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Sent after the response, so its timing does not tell which emails have an account.
      after(() =>
        sendMail({
          to: user.email,
          subject: 'Reset your Tome of Lotus password',
          text: `Someone asked to reset the password of your Tome of Lotus account.\n\nTo choose a new one, open this link within an hour:\n${url}\n\nIf it was not you, ignore this email. Your password stays as it is.\n`,
        }),
      );
    },
    onPasswordReset: async ({ user }) => {
      // Links from earlier emails would still work otherwise.
      await db
        .delete(schema.verification)
        .where(
          and(
            eq(schema.verification.value, user.id),
            like(schema.verification.identifier, 'reset-password:%'),
          ),
        );
    },
  },
  rateLimit: {
    enabled:
      process.env.NODE_ENV === 'production' &&
      process.env.AUTH_RATE_LIMIT !== 'off',
  },
  plugins: [username(), nextCookies()],
});
