"use server";

import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { asc } from "drizzle-orm";

export async function getProducts() {
  try {
    const data = await db.select().from(products).orderBy(asc(products.descricao));
    return data;
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}
