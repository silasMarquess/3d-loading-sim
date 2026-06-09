CREATE TYPE "public"."setor_empresa" AS ENUM('moveis', 'colchoes', 'eletronicos', 'alimentos', 'farmaceutico', 'textil', 'outros');--> statement-breakpoint
CREATE TYPE "public"."status_empresa" AS ENUM('pendente', 'ativo', 'suspenso');--> statement-breakpoint
CREATE TYPE "public"."status_importacao" AS ENUM('running', 'success', 'error');--> statement-breakpoint
CREATE TYPE "public"."status_pedido" AS ENUM('pendente', 'com_erros', 'pronto', 'em_rota', 'concluido');--> statement-breakpoint
CREATE TYPE "public"."tipo_banco" AS ENUM('sqlserver', 'postgresql', 'mysql', 'oracle', 'firebird');--> statement-breakpoint
CREATE TYPE "public"."tipo_conexao" AS ENUM('database', 'csv');--> statement-breakpoint
CREATE TABLE "email_verificacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"usado_em" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresa_conexoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tipo" "tipo_conexao" NOT NULL,
	"nome" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"tipo_banco" "tipo_banco",
	"config" jsonb,
	"mapeamento_colunas" jsonb,
	"filtro_status" jsonb,
	"sync_interval_minutos" integer DEFAULT 15,
	"ultima_sincronizacao" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empresas" (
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
	"lat" numeric,
	"lng" numeric,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "empresas_cnpj_unique" UNIQUE("cnpj"),
	CONSTRAINT "empresas_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "importacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conexao_id" uuid,
	"empresa_id" uuid NOT NULL,
	"status" "status_importacao" DEFAULT 'running' NOT NULL,
	"total_registros" integer DEFAULT 0,
	"erros" jsonb,
	"iniciado_em" timestamp DEFAULT now() NOT NULL,
	"finalizado_em" timestamp
);
--> statement-breakpoint
CREATE TABLE "pedido_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pedido_id" uuid NOT NULL,
	"produto_erp_codigo" text,
	"produto_erp_descricao" text,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"ordem_entrega" integer,
	"produto_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pedidos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"conexao_id" uuid,
	"erp_id" text NOT NULL,
	"cliente_nome" text,
	"cliente_erp_id" text,
	"cliente_id" uuid,
	"carregamento_id" uuid,
	"data_emissao" timestamp,
	"status_erp" text,
	"status" "status_pedido" DEFAULT 'pendente' NOT NULL,
	"observacao" text,
	"dados_originais_json" jsonb,
	"erros_json" jsonb,
	"importado_em" timestamp DEFAULT now() NOT NULL,
	"atualizado_em" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" DROP CONSTRAINT "products_sku_unique";--> statement-breakpoint
ALTER TABLE "carregamento_itens" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "carregamento_itens" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "carregamentos" ADD COLUMN "empresa_id" uuid;--> statement-breakpoint
ALTER TABLE "carregamentos" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "carregamentos" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "cidades" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "cidades" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "empresa_id" uuid;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "codigo_erp" text;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "sem_coordenadas" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "geocodificado_em" timestamp;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "empresa_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "is_kit" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "kit_volumes_json" json;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "empresa_id" uuid;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "email_verificacoes" ADD CONSTRAINT "email_verificacoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "empresa_conexoes" ADD CONSTRAINT "empresa_conexoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "importacoes" ADD CONSTRAINT "importacoes_conexao_id_empresa_conexoes_id_fk" FOREIGN KEY ("conexao_id") REFERENCES "public"."empresa_conexoes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "importacoes" ADD CONSTRAINT "importacoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_itens" ADD CONSTRAINT "pedido_itens_pedido_id_pedidos_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedidos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_itens" ADD CONSTRAINT "pedido_itens_produto_id_products_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_conexao_id_empresa_conexoes_id_fk" FOREIGN KEY ("conexao_id") REFERENCES "public"."empresa_conexoes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_carregamento_id_carregamentos_id_fk" FOREIGN KEY ("carregamento_id") REFERENCES "public"."carregamentos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pedidos_erp_empresa_conexao_uidx" ON "pedidos" USING btree ("erp_id","empresa_id","conexao_id");--> statement-breakpoint
CREATE INDEX "pedidos_empresa_idx" ON "pedidos" USING btree ("empresa_id");--> statement-breakpoint
CREATE INDEX "pedidos_status_idx" ON "pedidos" USING btree ("status");--> statement-breakpoint
CREATE INDEX "pedidos_conexao_idx" ON "pedidos" USING btree ("conexao_id");--> statement-breakpoint
ALTER TABLE "carregamentos" ADD CONSTRAINT "carregamentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_empresa_idx" ON "clientes" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_erp_empresa_uidx" ON "clientes" USING btree ("codigo_erp","empresa_id");--> statement-breakpoint
CREATE INDEX "products_empresa_idx" ON "products" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_sku_empresa_uidx" ON "products" USING btree ("sku","empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_descricao_empresa_uidx" ON "products" USING btree ("descricao","empresa_id");--> statement-breakpoint
CREATE INDEX "vehicles_empresa_idx" ON "vehicles" USING btree ("empresa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_descricao_empresa_uidx" ON "vehicles" USING btree ("descricao","empresa_id");