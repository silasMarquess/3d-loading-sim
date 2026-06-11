import { db } from "./lib/db";
import { pedidos, empresaConexoes } from "./lib/db/schema";
import { eq } from "drizzle-orm";

async function run() {
  const p = await db.select().from(pedidos).where(eq(pedidos.erpId, "17398"));
  console.log("Pedido 17398 (Local):", JSON.stringify(p, null, 2));

  const conexoes = await db.select().from(empresaConexoes);
  console.log("Conexoes:", JSON.stringify(conexoes, null, 2));

  process.exit(0);
}
run();
