import { db } from "./lib/db/index.js";
import { sql } from "drizzle-orm";

async function run() {
  console.log("Applying schema changes...");
  try {
    await db.execute(sql`ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "carregamento_id" uuid;`);
    await db.execute(sql`ALTER TABLE "pedidos" DROP CONSTRAINT IF EXISTS "pedidos_carregamento_id_carregamentos_id_fk";`);
    await db.execute(sql`ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_carregamento_id_carregamentos_id_fk" FOREIGN KEY ("carregamento_id") REFERENCES "carregamentos"("id") ON DELETE set null ON UPDATE no action;`);
    console.log("Success!");
  } catch (err) {
    console.error("Failed:", err);
  }
  process.exit(0);
}

run();
