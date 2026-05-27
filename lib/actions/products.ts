"use server";

import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";

async function getEmpresaId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return session.empresaId;
}

export async function getProducts() {
  try {
    const empresaId = await getEmpresaId();
    const data = await db
      .select()
      .from(products)
      .where(eq(products.empresaId, empresaId))
      .orderBy(asc(products.descricao));
    return data;
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

export interface ProductImportRow {
  descricao: string;
  sku?: string;
  comprimentoUtil: number;
  larguraUtil: number;
  alturaUtil: number;
  pesoKg: number;
}

export async function upsertProductsBatch(
  rows: ProductImportRow[]
): Promise<{ inserted: number; updated: number; errors: { row: number; message: string }[] }> {
  const empresaId = await getEmpresaId();
  let inserted = 0;
  let updated = 0;
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const valores = {
        empresaId,
        sku: row.sku ?? null,
        descricao: row.descricao,
        comprimentoUtil: row.comprimentoUtil.toString(),
        larguraUtil: row.larguraUtil.toString(),
        alturaUtil: row.alturaUtil.toString(),
        pesoKg: row.pesoKg.toString(),
      };

      const setValues = {
        descricao: sql`excluded.descricao`,
        comprimentoUtil: sql`excluded.comprimento_util`,
        larguraUtil: sql`excluded.largura_util`,
        alturaUtil: sql`excluded.altura_util`,
        pesoKg: sql`excluded.peso_kg`,
      };

      // Retorna xmax: 0 = inserido novo, > 0 = linha existente atualizada (trick PostgreSQL)
      const [result] = await db
        .insert(products)
        .values(valores)
        .onConflictDoUpdate({
          // Com SKU: deduplicação pelo SKU dentro da empresa
          // Sem SKU: deduplicação pela descrição exata dentro da empresa
          target: row.sku
            ? [products.sku, products.empresaId]
            : [products.descricao, products.empresaId],
          set: setValues,
        })
        .returning({ xmax: sql<string>`xmax::text` });

      if (result.xmax === "0") inserted++;
      else updated++;
    } catch (err) {
      errors.push({ row: i + 2, message: err instanceof Error ? err.message : "Erro desconhecido" });
    }
  }

  return { inserted, updated, errors };
}
