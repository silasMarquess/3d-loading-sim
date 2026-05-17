"use server";

import { db } from "@/lib/db";
import { carregamentos, carregamentoItens } from "@/lib/db/schema";

export async function createCarregamento(data: {
  idVeiculo: string;
  rotaJson: any;
  items: {
    produtoId: string;
    clienteId: string;
    quantidade: number;
    ordemDescarga: number;
  }[];
}) {
  try {
    return await db.transaction(async (tx) => {
      // 1. Criar o carregamento
      const [novoCarregamento] = await tx
        .insert(carregamentos)
        .values({
          idVeiculo: data.idVeiculo,
          status: "planejamento",
          rotaJson: data.rotaJson,
        })
        .returning({ id: carregamentos.id });

      // 2. Inserir os itens
      if (data.items.length > 0) {
        const itensToInsert = data.items.map((item) => ({
          carregamentoId: novoCarregamento.id,
          produtoId: item.produtoId,
          clienteId: item.clienteId,
          quantidade: item.quantidade,
          ordemDescarga: item.ordemDescarga,
        }));

        await tx.insert(carregamentoItens).values(itensToInsert);
      }

      return { success: true, carregamentoId: novoCarregamento.id };
    });
  } catch (error) {
    console.error("Error creating carregamento:", error);
    return { success: false, error: "Falha ao salvar o carregamento" };
  }
}
