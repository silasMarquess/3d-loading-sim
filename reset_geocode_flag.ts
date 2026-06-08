import { db } from "./lib/db/index.js";
import { clientes } from "./lib/db/schema.js";

async function run() {
  console.log("Resetando status de geocodificação...");
  await db.update(clientes).set({ 
    geocodificadoEm: null 
  });
  console.log("Feito!");
  process.exit(0);
}
run();
