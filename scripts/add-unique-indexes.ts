import { db } from "../lib/db/index";
import { sql } from "drizzle-orm";

async function main() {
  console.log("🔧 Aplicando índices UNIQUE no banco...\n");

  // 1. products: unique por (sku, empresa_id)
  await db.execute(sql`DROP INDEX IF EXISTS products_sku_empresa_uidx`);
  await db.execute(sql`
    CREATE UNIQUE INDEX products_sku_empresa_uidx
    ON products (sku, empresa_id)
  `);
  console.log("✅ products_sku_empresa_uidx criado (regular)");

  // 2. products: unique por (descricao, empresa_id)
  await db.execute(sql`DROP INDEX IF EXISTS products_descricao_empresa_uidx`);
  await db.execute(sql`
    CREATE UNIQUE INDEX products_descricao_empresa_uidx
    ON products (descricao, empresa_id)
  `);
  console.log("✅ products_descricao_empresa_uidx criado");

  // 3. vehicles: unique por (descricao, empresa_id)
  await db.execute(sql`DROP INDEX IF EXISTS vehicles_descricao_empresa_uidx`);
  await db.execute(sql`
    CREATE UNIQUE INDEX vehicles_descricao_empresa_uidx
    ON vehicles (descricao, empresa_id)
  `);
  console.log("✅ vehicles_descricao_empresa_uidx criado");

  // 4. clientes: unique por (codigo_erp, empresa_id)
  await db.execute(sql`DROP INDEX IF EXISTS clientes_erp_empresa_uidx`);
  await db.execute(sql`
    CREATE UNIQUE INDEX clientes_erp_empresa_uidx
    ON clientes (codigo_erp, empresa_id)
  `);
  console.log("✅ clientes_erp_empresa_uidx criado (regular)");

  console.log("\n🎉 Todos os índices aplicados com sucesso!");
  process.exit(0);
}

main().catch((e) => { console.error("❌ Erro:", e.message); process.exit(1); });
