ALTER TABLE "empresas" ADD COLUMN "cor_primaria" text DEFAULT '#ea580c';--> statement-breakpoint
ALTER TABLE "empresas" ADD COLUMN "logo_url" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "placa" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "renavam" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "consumo_medio" numeric;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "imagem_url" text;