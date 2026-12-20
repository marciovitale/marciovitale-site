import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

declare global {
  var __mvPool: Pool | undefined;
}

/**
 * Pool node-postgres. Em Neon, usar a connection string *pooled* em DATABASE_URL;
 * transações interativas reais (SELECT ... FOR UPDATE) funcionam via TCP/pg.
 */
function makePool() {
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idleTimeoutMillis: 10_000,
  });
}

export const pool: Pool = globalThis.__mvPool ?? makePool();
if (process.env.NODE_ENV !== "production") globalThis.__mvPool = pool;

export const db: DB = drizzle(pool, { schema });
export { schema };
