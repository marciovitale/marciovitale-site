/** Aplica as migrações SQL versionadas (drizzle/migrations) usando a conexão direta. */
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL_DIRECT (ou DATABASE_URL).");
  process.exit(1);
}
const pool = new Pool({ connectionString: url, max: 1 });
migrate(drizzle(pool), { migrationsFolder: "drizzle/migrations" })
  .then(() => console.log("Migrações aplicadas."))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
