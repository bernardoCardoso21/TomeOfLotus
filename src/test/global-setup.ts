import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

const server = 'postgres://tol:tol@localhost:5433';

export default async function setup() {
  const admin = new Client(`${server}/postgres`);
  await admin.connect();
  const existing = await admin.query(
    "select 1 from pg_database where datname = 'tol_unit'",
  );
  if (existing.rowCount === 0) await admin.query('create database tol_unit');
  await admin.end();

  const client = new Client(`${server}/tol_unit`);
  await client.connect();
  await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
  await client.end();
}
