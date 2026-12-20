import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** Banco de teste isolado: recria o schema e aplica as migrations reais (nunca SQLite). */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5432/mvhub_test";
  if (!/test/.test(url)) throw new Error("TEST_DATABASE_URL precisa apontar para um banco de teste");
  const pool = new Pool({ connectionString: url });
  await pool.query("drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;");
  await migrate(drizzle(pool), { migrationsFolder: "drizzle/migrations" });
  await pool.end();
}
