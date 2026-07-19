import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sql } from "drizzle-orm";

const client = postgres("postgresql://dev:182520@localhost:5432/db-3dsim");
const db = drizzle(client);

async function main() {
  console.log("Applying migration...");
  await db.execute(sql`ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "is_saldo" boolean DEFAULT false NOT NULL`);
  await db.execute(sql`ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "pedido_origem_id" uuid`);
  console.log("Done!");
  await client.end();
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
