import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    globalSetup: './src/test/global-setup.ts',
    env: { DATABASE_URL: 'postgres://tol:tol@localhost:5433/tol_unit' },
    // Test files share one database.
    fileParallelism: false,
  },
});
