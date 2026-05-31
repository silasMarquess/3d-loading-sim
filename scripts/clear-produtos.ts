import { db } from "../lib/db/index";
import { sql } from "drizzle-orm";

async function main() {
  // 1. Remove itens de carregamento que referenciam produtos com dimensões inválidas (= 0)
  const itens = await db.execute(sql`
    DELETE FROM carregamento_itens
    WHERE produto_id IN (
      SELECT id FROM products
      WHERE comprimento_util = '0' OR largura_util = '0' OR altura_util = '0'
         OR comprimento_util IS NULL OR largura_util IS NULL OR altura_util IS NULL
    )
  `);
  console.log("🧹 Itens de carregamento removidos:", (itens as any).rowCount ?? 0);

  // 2. Remove os produtos com dimensões inválidas
  const result = await db.execute(sql`
    DELETE FROM products
    WHERE comprimento_util = '0' OR largura_util = '0' OR altura_util = '0'
       OR comprimento_util IS NULL OR largura_util IS NULL OR altura_util IS NULL
  `);
  console.log("✅ Produtos com dimensões zeradas deletados:", (result as any).rowCount ?? "todos");

  // 3. Conta o que sobrou
  const count = await db.execute(sql`SELECT COUNT(*) as total FROM products`);
  const countAny = count as any;
  const total = countAny.rows?.[0] ? countAny.rows[0].total : (countAny[0] ? countAny[0].total : "0");
  console.log("📦 Produtos restantes no banco:", total);

  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
