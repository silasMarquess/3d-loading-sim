import { db } from "../lib/db";
import { pedidos, pedidoItens } from "../lib/db/schema";

async function main() {
  console.log("Deletando pedidoItens...");
  await db.delete(pedidoItens);
  
  console.log("Deletando pedidos...");
  await db.delete(pedidos);
  
  console.log("Tabelas de pedidos limpas com sucesso.");
  process.exit(0);
}

main().catch(console.error);
