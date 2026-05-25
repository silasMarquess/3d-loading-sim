"use server";

import { db } from "@/lib/db";
import { clientes } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";

async function getEmpresaId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return session.empresaId;
}

export async function getClients() {
  try {
    const empresaId = await getEmpresaId();
    const data = await db.query.clientes.findMany({
      where: eq(clientes.empresaId, empresaId),
    });
    return data.map((client) => ({
      ...client,
      lat: client.lat ? Number(client.lat) : undefined,
      lng: client.lng ? Number(client.lng) : undefined,
    }));
  } catch (error) {
    console.error("Failed to fetch clients:", error);
    return [];
  }
}

export async function getClient(id: string) {
  try {
    const empresaId = await getEmpresaId();
    const data = await db.query.clientes.findFirst({
      where: and(eq(clientes.id, id), eq(clientes.empresaId, empresaId)),
    });
    if (!data) return null;
    return {
      ...data,
      lat: data.lat ? Number(data.lat) : undefined,
      lng: data.lng ? Number(data.lng) : undefined,
    };
  } catch (error) {
    console.error("Failed to fetch client:", error);
    return null;
  }
}

export async function createClient(data: {
  nome: string;
  endereco?: string;
  lat?: number;
  lng?: number;
}) {
  try {
    const empresaId = await getEmpresaId();
    const [newClient] = await db
      .insert(clientes)
      .values({
        empresaId,
        nome: data.nome,
        endereco: data.endereco,
        lat: data.lat?.toString(),
        lng: data.lng?.toString(),
      })
      .returning();
    return { success: true, data: newClient };
  } catch (error) {
    console.error("Failed to create client:", error);
    return { success: false, error: "Failed to create client" };
  }
}

export async function updateClient(
  id: string,
  data: { nome: string; endereco?: string; lat?: number; lng?: number }
) {
  try {
    const empresaId = await getEmpresaId();
    const [updatedClient] = await db
      .update(clientes)
      .set({
        nome: data.nome,
        endereco: data.endereco,
        lat: data.lat?.toString(),
        lng: data.lng?.toString(),
      })
      .where(and(eq(clientes.id, id), eq(clientes.empresaId, empresaId)))
      .returning();
    return { success: true, data: updatedClient };
  } catch (error) {
    console.error("Failed to update client:", error);
    return { success: false, error: "Failed to update client" };
  }
}

export async function deleteClient(id: string) {
  try {
    const empresaId = await getEmpresaId();
    await db
      .delete(clientes)
      .where(and(eq(clientes.id, id), eq(clientes.empresaId, empresaId)));
    return { success: true };
  } catch (error) {
    console.error("Failed to delete client:", error);
    return { success: false, error: "Failed to delete client" };
  }
}
