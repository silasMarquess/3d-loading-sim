"use server";

import { db } from "../db";
import { empresas } from "../db/schema";
import { getSession } from "../auth/session";
import { eq } from "drizzle-orm";

export async function getEmpresaPerfil() {
  const session = await getSession();
  if (!session?.empresaId) return null;

  const [empresa] = await db
    .select({
      lat: empresas.lat,
      lng: empresas.lng,
      corPrimaria: empresas.corPrimaria,
      logoUrl: empresas.logoUrl,
    })
    .from(empresas)
    .where(eq(empresas.id, session.empresaId))
    .limit(1);

  return empresa;
}

export async function updateEmpresaCoordinates(lat: number, lng: number) {
  const session = await getSession();
  if (!session?.empresaId) throw new Error("Não autorizado");

  await db
    .update(empresas)
    .set({
      lat: lat.toString(), // o drizzle mapeia decimal como string às vezes, depende. O schema usa "numeric"
      lng: lng.toString(),
    })
    .where(eq(empresas.id, session.empresaId));

  return true;
}

export async function updateEmpresaConfig(data: { corPrimaria?: string; logoUrl?: string }) {
  const session = await getSession();
  if (!session?.empresaId) throw new Error("Não autorizado");

  await db
    .update(empresas)
    .set({
      ...(data.corPrimaria !== undefined && { corPrimaria: data.corPrimaria }),
      ...(data.logoUrl !== undefined && { logoUrl: data.logoUrl }),
    })
    .where(eq(empresas.id, session.empresaId));

  return true;
}
