import postgres from "postgres";
import * as dotenv from "dotenv";

dotenv.config();

const sql = postgres(process.env.DATABASE_URL!);

async function migrate() {
  console.log("🔄 Aplicando schema multi-tenant...");

  try {
    // Enums — usar DO block porque PostgreSQL não suporta "CREATE TYPE IF NOT EXISTS"
    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."setor_empresa" AS ENUM('moveis', 'colchoes', 'eletronicos', 'alimentos', 'farmaceutico', 'textil', 'outros');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `;
    console.log("  ✅ enum setor_empresa");

    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."status_empresa" AS ENUM('pendente', 'ativo', 'suspenso');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `;
    console.log("  ✅ enum status_empresa");

    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."status_importacao" AS ENUM('running', 'success', 'error');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `;
    console.log("  ✅ enum status_importacao");

    await sql`
      DO $$ BEGIN
        CREATE TYPE "public"."tipo_conexao" AS ENUM('database', 'csv');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `;
    console.log("  ✅ enum tipo_conexao");

    // Tabela empresas
    await sql`
      CREATE TABLE IF NOT EXISTS "empresas" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "nome_fantasia" text NOT NULL,
        "razao_social" text NOT NULL,
        "cnpj" text NOT NULL,
        "setor" "setor_empresa" NOT NULL,
        "email" text NOT NULL,
        "senha_hash" text NOT NULL,
        "email_verificado" boolean DEFAULT false NOT NULL,
        "status" "status_empresa" DEFAULT 'pendente' NOT NULL,
        "rua" text,
        "numero" text,
        "cep" text,
        "cidade" text,
        "estado" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        CONSTRAINT "empresas_cnpj_unique" UNIQUE("cnpj"),
        CONSTRAINT "empresas_email_unique" UNIQUE("email")
      )
    `;
    console.log("  ✅ empresas");

    // Tabela email_verificacoes
    await sql`
      CREATE TABLE IF NOT EXISTS "email_verificacoes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE cascade,
        "codigo" text NOT NULL,
        "expires_at" timestamp NOT NULL,
        "usado_em" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      )
    `;
    console.log("  ✅ email_verificacoes");

    // Tabela empresa_conexoes
    await sql`
      CREATE TABLE IF NOT EXISTS "empresa_conexoes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE cascade,
        "tipo" "tipo_conexao" NOT NULL,
        "nome" text NOT NULL,
        "ativo" boolean DEFAULT true NOT NULL,
        "config" jsonb,
        "mapeamento_colunas" jsonb,
        "ultima_sincronizacao" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL
      )
    `;
    console.log("  ✅ empresa_conexoes");

    // Tabela importacoes
    await sql`
      CREATE TABLE IF NOT EXISTS "importacoes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "conexao_id" uuid REFERENCES "empresa_conexoes"("id") ON DELETE set null,
        "empresa_id" uuid NOT NULL REFERENCES "empresas"("id") ON DELETE cascade,
        "status" "status_importacao" DEFAULT 'running' NOT NULL,
        "total_registros" integer DEFAULT 0,
        "erros" jsonb,
        "iniciado_em" timestamp DEFAULT now() NOT NULL,
        "finalizado_em" timestamp
      )
    `;
    console.log("  ✅ importacoes");

    // Adicionar colunas nas tabelas existentes
    const alterations = [
      { table: "vehicles", column: "empresa_id", type: 'uuid REFERENCES "empresas"("id") ON DELETE set null' },
      { table: "products", column: "empresa_id", type: 'uuid REFERENCES "empresas"("id") ON DELETE cascade' },
      { table: "carregamentos", column: "empresa_id", type: 'uuid REFERENCES "empresas"("id") ON DELETE set null' },
      { table: "clientes", column: "empresa_id", type: 'uuid REFERENCES "empresas"("id") ON DELETE cascade' },
      { table: "clientes", column: "codigo_erp", type: "text" },
      { table: "clientes", column: "sem_coordenadas", type: "boolean DEFAULT false NOT NULL" },
    ];

    for (const alt of alterations) {
      const exists = await sql`
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = ${alt.table} AND column_name = ${alt.column}
      `;
      if (exists.length === 0) {
        await sql.unsafe(`ALTER TABLE "${alt.table}" ADD COLUMN "${alt.column}" ${alt.type}`);
        console.log(`  ✅ ${alt.table}.${alt.column}`);
      } else {
        console.log(`  ℹ️  ${alt.table}.${alt.column} já existe`);
      }
    }

    // Remover unique constraint do sku (se existir)
    await sql`ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_sku_unique"`;

    // Índices
    await sql`CREATE INDEX IF NOT EXISTS "products_empresa_idx" ON "products" USING btree ("empresa_id")`;
    await sql`CREATE INDEX IF NOT EXISTS "clientes_empresa_idx" ON "clientes" USING btree ("empresa_id")`;
    console.log("  ✅ Índices criados");

    console.log("\n✅ Schema multi-tenant aplicado com sucesso!");
  } catch (err) {
    console.error("❌ Erro:", err);
  } finally {
    await sql.end();
  }
}

migrate();
