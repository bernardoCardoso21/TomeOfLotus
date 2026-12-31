import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { username } from 'better-auth/plugins';
import { db } from '@/db/client';
import * as schema from '@/db/schema';

export const auth = betterAuth({
  baseURL: process.env.APP_URL,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: { enabled: true },
  rateLimit: {
    enabled:
      process.env.NODE_ENV === 'production' &&
      process.env.AUTH_RATE_LIMIT !== 'off',
  },
  plugins: [username(), nextCookies()],
});
