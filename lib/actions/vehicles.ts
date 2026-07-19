"use server";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";

async function getEmpresaId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return session.empresaId;
}

export async function getVehicles() {
  try {
    const empresaId = await getEmpresaId();
    const data = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.empresaId, empresaId))
      .orderBy(asc(vehicles.descricao));
    return data;
  } catch (error) {
    console.error("Error fetching vehicles:", error);
    return [];
  }
}

export async function createVehicle(data: {
  descricao: string;
  placa?: string;
  renavam?: string;
  comprimentoUtil: number;
  larguraUtil: number;
  alturaUtil: number;
  capacidadeKg?: number;
  consumoMedio?: number;
  imagemUrl?: string | null;
}) {
  try {
    const empresaId = await getEmpresaId();
    await db.insert(vehicles).values({
      empresaId,
      descricao: data.descricao,
      comprimentoUtil: data.comprimentoUtil.toString(),
      larguraUtil: data.larguraUtil.toString(),
      alturaUtil: data.alturaUtil.toString(),
      capacidadeKg: data.capacidadeKg ? data.capacidadeKg.toString() : null,
      consumoMedio: data.consumoMedio ? data.consumoMedio.toString() : null,
      imagemUrl: data.imagemUrl || null,
    });
    return { success: true };
  } catch (error) {
    console.error("Error creating vehicle:", error);
    return { success: false, error: "Failed to create vehicle" };
  }
}

export async function updateVehicle(
  id: string,
  data: Partial<{
    descricao: string;
    placa?: string;
    renavam?: string;
    comprimentoUtil: number;
    larguraUtil: number;
    alturaUtil: number;
    capacidadeKg?: number;
    consumoMedio?: number;
    imagemUrl?: string | null;
  }>
) {
  try {
    const empresaId = await getEmpresaId();
    const updateData: Parameters<typeof db.update>[0] extends infer T ? Partial<Record<string, unknown>> : never = {};
    if (data.descricao) updateData.descricao = data.descricao;
    if (data.comprimentoUtil) updateData.comprimentoUtil = data.comprimentoUtil.toString();
    if (data.larguraUtil) updateData.larguraUtil = data.larguraUtil.toString();
    if (data.alturaUtil) updateData.alturaUtil = data.alturaUtil.toString();
    if (data.capacidadeKg) updateData.capacidadeKg = data.capacidadeKg.toString();
    if (data.consumoMedio !== undefined) updateData.consumoMedio = data.consumoMedio ? data.consumoMedio.toString() : null;
    if (data.imagemUrl !== undefined) updateData.imagemUrl = data.imagemUrl;

    await db
      .update(vehicles)
      .set(updateData)
      .where(and(eq(vehicles.id, id), eq(vehicles.empresaId, empresaId)));
    return { success: true };
  } catch (error) {
    console.error("Error updating vehicle:", error);
    return { success: false, error: "Failed to update vehicle" };
  }
}

export async function deleteVehicle(id: string) {
  try {
    const empresaId = await getEmpresaId();
    await db
      .delete(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.empresaId, empresaId)));
    return { success: true };
  } catch (error) {
    console.error("Error deleting vehicle:", error);
    return { success: false, error: "Failed to delete vehicle" };
  }
}

export interface VehicleImportRow {
  descricao: string;
  comprimentoUtil: number;
  larguraUtil: number;
  alturaUtil: number;
  capacidadeKg?: number;
  consumoMedio?: number;
}

export async function upsertVehiclesBatch(
  rows: VehicleImportRow[]
): Promise<{ inserted: number; updated: number; errors: { row: number; message: string }[] }> {
  const empresaId = await getEmpresaId();
  let inserted = 0;
  let updated = 0;
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const [result] = await db
        .insert(vehicles)
        .values({
          empresaId,
          descricao: row.descricao,
          comprimentoUtil: row.comprimentoUtil.toString(),
          larguraUtil: row.larguraUtil.toString(),
          alturaUtil: row.alturaUtil.toString(),
          capacidadeKg: row.capacidadeKg ? row.capacidadeKg.toString() : null,
          consumoMedio: row.consumoMedio ? row.consumoMedio.toString() : null,
        })
        .onConflictDoUpdate({
          // Deduplica pela descrição exata dentro da empresa
          target: [vehicles.descricao, vehicles.empresaId],
          set: {
            comprimentoUtil: sql`excluded.comprimento_util`,
            larguraUtil: sql`excluded.largura_util`,
            alturaUtil: sql`excluded.altura_util`,
            capacidadeKg: sql`excluded.capacidade_kg`,
            consumoMedio: sql`excluded.consumo_medio`,
          },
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

export async function getVehicleById(id: string) {
  try {
    const empresaId = await getEmpresaId();
    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.empresaId, empresaId)))
      .limit(1);
    return vehicle || null;
  } catch (error) {
    console.error("Error fetching vehicle by id:", error);
    return null;
  }
}
