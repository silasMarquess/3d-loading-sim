import { db } from "../lib/db/index";
import { sql } from "drizzle-orm";

async function main() {
  console.log("🔍 Verificando duplicados no banco de dados...\n");

  // 1. Verificar quais tabelas existem
  const tables: any = await db.execute(sql`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
  `);
  console.log("📂 Tabelas públicas encontradas:", tables.map((r: any) => r.table_name));

  // 2. Buscar todas as empresas
  const empresas: any = await db.execute(sql`
    SELECT id, nome_fantasia, razao_social 
    FROM empresas 
  `);

  if (!empresas || empresas.length === 0) {
    console.log("❌ Nenhuma empresa cadastrada no banco. Total de produtos cadastrados geral:");
    const prodCount: any = await db.execute(sql`SELECT COUNT(*) as total FROM products`);
    console.log("- Geral Products:", prodCount?.[0]);
    process.exit(0);
  }

  console.log("🏢 Empresas correspondentes encontradas:");
  empresas.forEach((emp: any) => {
    console.log(`- ID: ${emp.id} | Nome: ${emp.nome_fantasia} (${emp.razao_social})`);
  });

  const empresaIds = empresas.map((emp: any) => emp.id);

  // 3. Buscar produtos duplicados (mesma descrição, comprimento, largura, altura) para essas empresas
  for (const empId of empresaIds) {
    console.log(`\n📊 Verificando duplicados para a empresa ID: ${empId}...`);

    const dupQuery: any = await db.execute(sql`
      SELECT 
        descricao, 
        comprimento_util, 
        largura_util, 
        altura_util, 
        COUNT(*) as total_duplicados,
        ARRAY_AGG(id) as ids,
        ARRAY_AGG(sku) as skus
      FROM products
      WHERE empresa_id = ${empId}
      GROUP BY descricao, comprimento_util, largura_util, altura_util
      HAVING COUNT(*) > 1
    `);

    if (!dupQuery || dupQuery.length === 0) {
      console.log("✅ Nenhum produto duplicado (com mesma descrição e dimensões) encontrado!");
    } else {
      console.log(`⚠️ Encontrados ${dupQuery.length} grupos de produtos duplicados:`);
      dupQuery.forEach((row: any) => {
        console.log(`\n📦 Produto: "${row.descricao}"`);
        console.log(`   Dimensões: ${row.comprimento_util} x ${row.largura_util} x ${row.altura_util} cm`);
        console.log(`   Total de ocorrências: ${row.total_duplicados}`);
        console.log(`   SKUs: ${row.skus}`);
        console.log(`   IDs: ${row.ids}`);
      });
    }
  }

  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Erro:", e);
  process.exit(1);
});
