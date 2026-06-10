"use server";

import { db } from "@/lib/db";
import { clientes } from "@/lib/db/schema";
import { and, eq, sql } from "drizzle-orm";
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
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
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
        bairro: data.bairro,
        cidade: data.cidade,
        estado: data.estado,
        cep: data.cep,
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
  data: { nome: string; endereco?: string; bairro?: string; cidade?: string; estado?: string; cep?: string; lat?: number; lng?: number }
) {
  try {
    const empresaId = await getEmpresaId();
    const [updatedClient] = await db
      .update(clientes)
      .set({
        nome: data.nome,
        endereco: data.endereco,
        bairro: data.bairro,
        cidade: data.cidade,
        estado: data.estado,
        cep: data.cep,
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
export interface ClienteImportRow {
  nome: string;
  codigoErp?: string;
  endereco?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  lat?: number;
  lng?: number;
}

export async function upsertClientsBatch(
  rows: ClienteImportRow[]
): Promise<{ inserted: number; updated: number; errors: { row: number; message: string }[] }> {
  const empresaId = await getEmpresaId();
  let inserted = 0;
  let updated = 0;
  const errors: { row: number; message: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      if (row.codigoErp) {
        // Upsert por codigoErp — retorna xmax para detectar insert vs update
        const [result] = await db
          .insert(clientes)
          .values({
            empresaId,
            nome: row.nome,
            codigoErp: row.codigoErp,
            endereco: row.endereco,
            bairro: row.bairro,
            cidade: row.cidade,
            estado: row.estado,
            cep: row.cep,
            lat: row.lat?.toString(),
            lng: row.lng?.toString(),
          })
          .onConflictDoUpdate({
            target: [clientes.codigoErp, clientes.empresaId],
            set: {
              nome: sql`excluded.nome`,
              endereco: sql`COALESCE(excluded.endereco, clientes.endereco)`,
              bairro: sql`COALESCE(excluded.bairro, clientes.bairro)`,
              cidade: sql`COALESCE(excluded.cidade, clientes.cidade)`,
              estado: sql`COALESCE(excluded.estado, clientes.estado)`,
              cep: sql`COALESCE(excluded.cep, clientes.cep)`,
              lat: sql`COALESCE(excluded.lat, clientes.lat)`,
              lng: sql`COALESCE(excluded.lng, clientes.lng)`,
            },
          })
          .returning({ xmax: sql<string>`xmax::text` });

        if (result.xmax === "0") inserted++;
        else updated++;
      } else {
        // Tenta achar cliente pelo nome para evitar duplicidade
        const [existing] = await db
          .select({ id: clientes.id, endereco: clientes.endereco, bairro: clientes.bairro, cidade: clientes.cidade, estado: clientes.estado, cep: clientes.cep, lat: clientes.lat, lng: clientes.lng })
          .from(clientes)
          .where(and(eq(clientes.empresaId, empresaId), eq(clientes.nome, row.nome)))
          .limit(1);

        if (existing) {
          // Atualiza cliente existente (deduplicação por nome)
          await db
            .update(clientes)
            .set({
              endereco: row.endereco || existing.endereco,
              bairro: row.bairro || existing.bairro,
              cidade: row.cidade || existing.cidade,
              estado: row.estado || existing.estado,
              cep: row.cep || existing.cep,
              lat: row.lat?.toString() || existing.lat,
              lng: row.lng?.toString() || existing.lng,
            })
            .where(eq(clientes.id, existing.id));
          updated++;
        } else {
          // Insert simples se não encontrar nada
          await db.insert(clientes).values({
            empresaId,
            nome: row.nome,
            endereco: row.endereco,
            bairro: row.bairro,
            cidade: row.cidade,
            estado: row.estado,
            cep: row.cep,
            lat: row.lat?.toString(),
            lng: row.lng?.toString(),
          });
          inserted++;
        }
      }
    } catch (err) {
      errors.push({ row: i + 2, message: err instanceof Error ? err.message : "Erro desconhecido" });
    }
  }

  return { inserted, updated, errors };
}
