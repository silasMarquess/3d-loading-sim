CREATE TABLE "carregamento_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"carregamento_id" uuid NOT NULL,
	"produto_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"ordem_descarga" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "carregamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_veiculo" uuid NOT NULL,
	"data_saida" timestamp,
	"status" text DEFAULT 'planejamento' NOT NULL,
	"rota_json" json,
	"lista_produtos_json" json,
	"ocupacao_final" numeric,
	"data_geracao_roteiro" timestamp DEFAULT now() NOT NULL,
	"status_avaria" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "cidades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"estado" text NOT NULL,
	"lat" numeric,
	"lng" numeric
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"cidade_id" uuid,
	"endereco" text,
	"lat" numeric,
	"lng" numeric
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sku" text,
	"descricao" text NOT NULL,
	"comprimento_util" numeric NOT NULL,
	"largura_util" numeric NOT NULL,
	"altura_util" numeric NOT NULL,
	"peso_kg" numeric NOT NULL,
	CONSTRAINT "products_sku_unique" UNIQUE("sku")
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"descricao" text NOT NULL,
	"comprimento_util" numeric NOT NULL,
	"largura_util" numeric NOT NULL,
	"altura_util" numeric NOT NULL,
	"capacidade_kg" numeric
);
--> statement-breakpoint
ALTER TABLE "carregamento_itens" ADD CONSTRAINT "carregamento_itens_carregamento_id_carregamentos_id_fk" FOREIGN KEY ("carregamento_id") REFERENCES "public"."carregamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carregamento_itens" ADD CONSTRAINT "carregamento_itens_produto_id_products_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carregamento_itens" ADD CONSTRAINT "carregamento_itens_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carregamentos" ADD CONSTRAINT "carregamentos_id_veiculo_vehicles_id_fk" FOREIGN KEY ("id_veiculo") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_cidade_id_cidades_id_fk" FOREIGN KEY ("cidade_id") REFERENCES "public"."cidades"("id") ON DELETE set null ON UPDATE no action;