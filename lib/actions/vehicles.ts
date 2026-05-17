"use server";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";

export async function getVehicles() {
  try {
    const data = await db.select().from(vehicles).orderBy(asc(vehicles.descricao));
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
    await db.insert(vehicles).values({
      descricao: data.descricao,
      placa: data.placa,
      renavam: data.renavam,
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

export async function updateVehicle(id: string, data: Partial<{
  descricao: string;
  placa?: string;
  renavam?: string;
  comprimentoUtil: number;
  larguraUtil: number;
  alturaUtil: number;
  capacidadeKg?: number;
}>) {
  try {
    const updateData: any = { ...data };
    if (data.comprimentoUtil) updateData.comprimentoUtil = data.comprimentoUtil.toString();
    if (data.larguraUtil) updateData.larguraUtil = data.larguraUtil.toString();
    if (data.alturaUtil) updateData.alturaUtil = data.alturaUtil.toString();
    if (data.capacidadeKg) updateData.capacidadeKg = data.capacidadeKg.toString();

    await db.update(vehicles).set(updateData).where(eq(vehicles.id, id));
    return { success: true };
  } catch (error) {
    console.error("Error updating vehicle:", error);
    return { success: false, error: "Failed to update vehicle" };
  }
}

export async function deleteVehicle(id: string) {
  try {
    await db.delete(vehicles).where(eq(vehicles.id, id));
    return { success: true };
  } catch (error) {
    console.error("Error deleting vehicle:", error);
    return { success: false, error: "Failed to delete vehicle" };
  }
}
