"use server";

import { db } from "@/lib/db";
import { clientes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function getClients() {
  try {
    const data = await db.query.clientes.findMany();
    // Convert decimal strings to numbers for the frontend
    return data.map(client => ({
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
    const data = await db.query.clientes.findFirst({
      where: eq(clientes.id, id)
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
    const [newClient] = await db.insert(clientes).values({
      nome: data.nome,
      endereco: data.endereco,
      lat: data.lat?.toString(), // Drizzle handles decimal as string in some drivers
      lng: data.lng?.toString(),
    }).returning();
    
    return { success: true, data: newClient };
  } catch (error) {
    console.error("Failed to create client:", error);
    return { success: false, error: "Failed to create client" };
  }
}

export async function updateClient(id: string, data: {
  nome: string;
  endereco?: string;
  lat?: number;
  lng?: number;
}) {
  try {
    const [updatedClient] = await db.update(clientes)
      .set({
        nome: data.nome,
        endereco: data.endereco,
        lat: data.lat?.toString(),
        lng: data.lng?.toString(),
      })
      .where(eq(clientes.id, id))
      .returning();
      
    return { success: true, data: updatedClient };
  } catch (error) {
    console.error("Failed to update client:", error);
    return { success: false, error: "Failed to update client" };
  }
}

export async function deleteClient(id: string) {
  try {
    await db.delete(clientes).where(eq(clientes.id, id));
    return { success: true };
  } catch (error) {
    console.error("Failed to delete client:", error);
    return { success: false, error: "Failed to delete client" };
  }
}
