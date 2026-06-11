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

      // Tenta achar o produto pelo SKU (se existir)
      let existing;
      if (row.sku) {
        [existing] = await db
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.empresaId, empresaId), eq(products.sku, row.sku)))
          .limit(1);
          
        // Se não achou pelo SKU, tenta pela descrição para evitar violação do índice único de descrição
        if (!existing) {
          [existing] = await db
            .select({ id: products.id })
            .from(products)
            .where(and(eq(products.empresaId, empresaId), eq(products.descricao, row.descricao)))
            .limit(1);
        }
      } else {
        // Sem SKU, busca apenas pela descrição
        [existing] = await db
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.empresaId, empresaId), eq(products.descricao, row.descricao)))
          .limit(1);
      }

      if (existing) {
        // Atualiza
        await db
          .update(products)
          .set({
            sku: row.sku ?? null,
            descricao: row.descricao,
            comprimentoUtil: row.comprimentoUtil.toString(),
            larguraUtil: row.larguraUtil.toString(),
            alturaUtil: row.alturaUtil.toString(),
            pesoKg: row.pesoKg.toString(),
          })
          .where(eq(products.id, existing.id));
        updated++;
      } else {
        // Insere novo
        await db.insert(products).values(valores);
        inserted++;
      }
    } catch (err) {
      errors.push({ row: i + 2, message: err instanceof Error ? err.message : "Erro desconhecido" });
    }
  }

  return { inserted, updated, errors };
}

export async function saveProduct(data: Omit<ProductImportRow, "sku"> & { sku?: string | null, id?: string, isKit?: boolean, kitVolumesJson?: any }) {
  const empresaId = await getEmpresaId();
  const valores = {
    empresaId,
    sku: data.sku || null,
    descricao: data.descricao,
    comprimentoUtil: data.comprimentoUtil.toString(),
    larguraUtil: data.larguraUtil.toString(),
    alturaUtil: data.alturaUtil.toString(),
    pesoKg: data.pesoKg.toString(),
    isKit: data.isKit || false,
    kitVolumesJson: data.kitVolumesJson || null,
  };

  try {
    if (data.id && data.id.length > 20) { // Check if it's a UUID and not a temp Date.now() string
      const [existing] = await db.select().from(products).where(and(eq(products.id, data.id), eq(products.empresaId, empresaId)));
      if (existing) {
        const [updated] = await db.update(products).set(valores).where(eq(products.id, data.id)).returning();
        return updated;
      }
    }

    const [inserted] = await db.insert(products).values(valores).returning();
    return inserted;
  } catch (error: any) {
    console.error("Error saving product:", error);
    if (error.code === '23505') {
      return { error: "Já existe um produto cadastrado com esta mesma descrição ou código." };
    }
    return { error: "Erro interno ao salvar o produto." };
  }
}

export async function deleteProduct(id: string) {
  const empresaId = await getEmpresaId();
  await db.delete(products).where(and(eq(products.id, id), eq(products.empresaId, empresaId)));
  return { success: true };
}
