import { execSync } from 'node:child_process';
import { Client } from 'pg';

const databaseUrl = 'postgres://tol:tol@localhost:5433/tol_test';

const services = {
  Mailpit: 'http://localhost:8025/api/v1/info',
  'mock OAuth server':
    'http://localhost:8090/default/.well-known/openid-configuration',
};

async function resetDatabase() {
  execSync('npm run db:prepare', {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
  const client = new Client(databaseUrl);
  await client.connect();
  const { rows } = await client.query<{ name: string }>(
    "select quote_ident(tablename) as name from pg_tables where schemaname = 'public' and tablename <> 'card'",
  );
  await client.query(`truncate ${rows.map((row) => row.name).join(', ')}`);
  await client.end();
}

export default async function globalSetup() {
  for (const [name, url] of Object.entries(services)) {
    const ok = await fetch(url).then(
      (r) => r.ok,
      () => false,
    );
    if (!ok)
      throw new Error(
        `${name} is not reachable at ${url}. Run: docker compose up -d`,
      );
  }
  await resetDatabase();
}
