import { db } from "../lib/db";
import { products } from "../lib/db/schema";
import { like } from "drizzle-orm";

async function main() {
  const prods = await db.select().from(products).where(like(products.sku, '%42001%'));
  console.log("Produtos com SKU 42001:");
  console.log(prods.map(p => ({ id: p.id, descricao: p.descricao, sku: `"${p.sku}"`, isKit: p.isKit })));
  process.exit(0);
}

main().catch(console.error);
