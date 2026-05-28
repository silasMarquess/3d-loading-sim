import { db } from "../lib/db/index";
import { sql } from "drizzle-orm";

async function main() {
  console.log("🚀 Aplicando migração do Módulo de Pedidos ERP...\n");

  // 1. Enums novos
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE tipo_banco AS ENUM ('sqlserver','postgresql','mysql','oracle','firebird');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `);
  console.log("✅ Enum tipo_banco criado");

  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE status_pedido AS ENUM ('pendente','com_erros','pronto','em_rota','concluido');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$
  `);
  console.log("✅ Enum status_pedido criado");

  // 2. Colunas novas em empresa_conexoes
  await db.execute(sql`
    ALTER TABLE empresa_conexoes
      ADD COLUMN IF NOT EXISTS tipo_banco          tipo_banco,
      ADD COLUMN IF NOT EXISTS filtro_status       jsonb,
      ADD COLUMN IF NOT EXISTS sync_interval_minutos integer DEFAULT 15
  `);
  console.log("✅ Colunas adicionadas em empresa_conexoes");

  // 3. Tabela pedidos
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS pedidos (
      id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      empresa_id          UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
      conexao_id          UUID REFERENCES empresa_conexoes(id) ON DELETE SET NULL,
      erp_id              TEXT NOT NULL,
      cliente_nome        TEXT,
      cliente_erp_id      TEXT,
      cliente_id          UUID REFERENCES clientes(id) ON DELETE SET NULL,
      data_emissao        TIMESTAMPTZ,
      status_erp          TEXT,
      status              status_pedido NOT NULL DEFAULT 'pendente',
      observacao          TEXT,
      dados_originais_json JSONB,
      erros_json          JSONB,
      importado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  console.log("✅ Tabela pedidos criada");

  // 4. Índices da tabela pedidos
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS pedidos_erp_empresa_uidx ON pedidos (erp_id, empresa_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS pedidos_empresa_idx            ON pedidos (empresa_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS pedidos_status_idx             ON pedidos (status)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS pedidos_conexao_idx            ON pedidos (conexao_id)`);
  console.log("✅ Índices de pedidos criados");

  // 5. Tabela pedido_itens
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS pedido_itens (
      id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      pedido_id             UUID NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
      produto_erp_codigo    TEXT,
      produto_erp_descricao TEXT,
      quantidade            INTEGER NOT NULL DEFAULT 1,
      ordem_entrega         INTEGER,
      produto_id            UUID REFERENCES products(id) ON DELETE SET NULL
    )
  `);
  console.log("✅ Tabela pedido_itens criada");

  await db.execute(sql`CREATE INDEX IF NOT EXISTS pedido_itens_pedido_idx   ON pedido_itens (pedido_id)`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS pedido_itens_produto_idx  ON pedido_itens (produto_id)`);
  console.log("✅ Índices de pedido_itens criados");

  console.log("\n🎉 Migração concluída com sucesso!");
  process.exit(0);
}

main().catch((e) => {
  console.error("❌ Erro na migração:", e.message);
  process.exit(1);
});
