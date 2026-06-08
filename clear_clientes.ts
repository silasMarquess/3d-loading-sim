import { db } from "./lib/db/index.js";
import { clientes, carregamentos } from "./lib/db/schema.js";

async function run() {
  console.log("Iniciando limpeza da tabela de clientes...");
  try {
    // Excluir carregamentos primeiro para evitar conflitos
    console.log("Apagando carregamentos para liberar restrições...");
    await db.delete(carregamentos);
    
    console.log("Apagando todos os clientes...");
    await db.delete(clientes);

    console.log("Limpeza de clientes concluída!");
  } catch (err) {
    console.error("Erro ao limpar clientes:", err);
  }
  process.exit(0);
}
run();
