import { db } from "./lib/db/index.js";
import { clientes } from "./lib/db/schema.js";

async function run() {
  console.log("Limpando coordenadas incorretas...");
  await db.update(clientes).set({ 
    lat: null, 
    lng: null, 
    geocodificadoEm: null 
  });
  console.log("Feito!");
  process.exit(0);
}
run();
