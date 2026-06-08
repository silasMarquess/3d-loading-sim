import { db } from "./lib/db/index.js";
import { clientes, products, carregamentos } from "./lib/db/schema.js";

async function run() {
  console.log("Iniciando limpeza do banco...");
  try {
    // Excluir carregamentos primeiro para evitar conflitos de restrição (restrict)
    console.log("Apagando carregamentos para liberar restrições...");
    await db.delete(carregamentos);
    
    console.log("Apagando todos os produtos...");
    await db.delete(products);

    console.log("Apagando todos os clientes...");
    await db.delete(clientes);

    console.log("Limpeza concluída! Pedidos mantidos.");
  } catch (err) {
    console.error("Erro ao limpar:", err);
  }
  process.exit(0);
}
run();
