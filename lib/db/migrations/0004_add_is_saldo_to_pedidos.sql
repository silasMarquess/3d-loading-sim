ALTER TABLE "pedidos" ADD COLUMN "is_saldo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pedidos" ADD COLUMN "pedido_origem_id" uuid;