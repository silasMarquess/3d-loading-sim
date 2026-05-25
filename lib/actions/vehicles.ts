"use server";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { and, asc, eq } from "drizzle-orm";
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
