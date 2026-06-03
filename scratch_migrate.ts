import { db } from "./lib/db/index.js";
import { pedidos, carregamentos, carregamentoItens } from "./lib/db/schema.js";
import { eq, isNull, and } from "drizzle-orm";

async function run() {
  const openCarregamentos = await db.select().from(carregamentos).where(eq(carregamentos.status, "planejamento"));
  console.log("Open carregamentos:", openCarregamentos.length);

  for (const carr of openCarregamentos) {
    const items = await db.select().from(carregamentoItens).where(eq(carregamentoItens.carregamentoId, carr.id));
    const clienteIds = [...new Set(items.map(i => i.clienteId))].filter(Boolean) as string[];

    console.log("Carr", carr.id, "has clients", clienteIds);

    for (const cId of clienteIds) {
      const peds = await db.select().from(pedidos).where(
        and(
          eq(pedidos.clienteId, cId),
          eq(pedidos.status, "em_rota"),
          isNull(pedidos.carregamentoId)
        )
      );

      console.log(`Found ${peds.length} orphan em_rota pedidos for client ${cId}`);

      if (peds.length > 0) {
        for (const p of peds) {
          await db.update(pedidos).set({ carregamentoId: carr.id }).where(eq(pedidos.id, p.id));
          console.log(`Linked pedido ${p.id} to carregamento ${carr.id}`);
        }
      }
    }
  }
  process.exit(0);
}

run();
