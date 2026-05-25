"use server";

import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { and, asc, eq } from "drizzle-orm";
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
