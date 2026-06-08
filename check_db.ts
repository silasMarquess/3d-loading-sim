import { db } from "./lib/db/index.js";
import { clientes } from "./lib/db/schema.js";

async function run() {
  const all = await db.select().from(clientes).limit(5);
  console.log(all);
  process.exit(0);
}
run();
