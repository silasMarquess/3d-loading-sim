import { db } from "./lib/db/index.js";
import { pedidos } from "./lib/db/schema.js";
import { inArray } from "drizzle-orm";

async function run() {
  const clients = [
    '9a0b11c1-5e32-4e09-99a8-ba6e884d5049',
    '90189bfc-6d47-4581-a058-641c5f541443',
    '88e9b983-d117-4517-b47f-0e78f30ad1c4'
  ];
  const peds = await db.select().from(pedidos).where(inArray(pedidos.clienteId, clients));
  console.log(peds.map(p => ({ id: p.id, status: p.status, carregamentoId: p.carregamentoId, clienteId: p.clienteId })));
  process.exit(0);
}

run();
