import { defineConfig, devices } from '@playwright/test';

const appPort = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 4,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './e2e/support/global-setup.ts',
  use: {
    baseURL: `http://localhost:${appPort}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: 'card-images.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    // A failed card search pauses searching for the whole app, so the tests
    // that make one run after the others.
    {
      name: 'card-images',
      testMatch: 'card-images.spec.ts',
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node e2e/fake-deck-source/server.mjs',
      url: 'http://localhost:4010/health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run e2e:app',
      url: `http://localhost:${appPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        PORT: String(appPort),
        NEXT_DIST_DIR: '.next-e2e',
        APP_URL: `http://localhost:${appPort}`,
        DATABASE_URL: 'postgres://tol:tol@localhost:5433/tol_test',
        // Every test signs up from the same address.
        AUTH_RATE_LIMIT: 'off',
        DECK_SOURCE: 'fake',
        FAKE_DECK_SOURCE_URL: 'http://localhost:4010',
        CARD_VAULT_URL: 'http://localhost:4010/card-vault',
        HERO_ART_DIR: 'e2e/fixtures/hero-art',
        UPLOAD_DIR: 'test-results/uploads',
        SMTP_HOST: 'localhost',
        SMTP_PORT: '1025',
        BETTER_AUTH_SECRET: 'e2e-only-secret-not-for-real-use-000000',
      },
    },
  ],
});
