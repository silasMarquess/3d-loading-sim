"use server";

import { db } from "@/lib/db";
import { carregamentos, carregamentoItens, pedidos, vehicles, products, clientes } from "@/lib/db/schema";
import { inArray, eq, desc, and } from "drizzle-orm";
import { getSession } from "../auth/session";

export async function createCarregamento(data: {
  idVeiculo: string;
  rotaJson: any;
  pedidoIds?: string[];
  items: {
    produtoId: string;
    clienteId: string;
    quantidade: number;
    ordemDescarga: number;
  }[];
}) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) {
      throw new Error("Não autenticado");
    }

    return await db.transaction(async (tx) => {
      // 1. Criar o carregamento
      const [novoCarregamento] = await tx
        .insert(carregamentos)
        .values({
          empresaId,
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

      // 3. Atualizar pedidos vinculados para tirar da mesa de operações
      if (data.pedidoIds && data.pedidoIds.length > 0) {
        await tx
          .update(pedidos)
          .set({ status: "em_rota", atualizadoEm: new Date() })
          .where(inArray(pedidos.id, data.pedidoIds));
      }

      return { success: true, carregamentoId: novoCarregamento.id };
    });
  } catch (error) {
    console.error("Error creating carregamento:", error);
    return { success: false, error: "Falha ao salvar o carregamento" };
  }
}

export async function getCarregamentos() {
  const session = await getSession();
  const empresaId = session?.empresaId;
  
  if (!empresaId) return [];

  const records = await db
    .select({
      id: carregamentos.id,
      status: carregamentos.status,
      dataSaida: carregamentos.dataSaida,
      dataGeracaoRoteiro: carregamentos.dataGeracaoRoteiro,
      rotaJson: carregamentos.rotaJson,
      ocupacaoFinal: carregamentos.ocupacaoFinal,
      veiculo: {
        id: vehicles.id,
        descricao: vehicles.descricao,
        capacidadeKg: vehicles.capacidadeKg,
      }
    })
    .from(carregamentos)
    .leftJoin(vehicles, eq(carregamentos.idVeiculo, vehicles.id))
    .where(eq(carregamentos.empresaId, empresaId))
    .orderBy(desc(carregamentos.dataGeracaoRoteiro));

  return records;
}

export async function getCarregamentoById(id: string) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  
  if (!empresaId) return null;

  // 1. Get Carregamento & Vehicle
  const [carregamento] = await db
    .select({
      id: carregamentos.id,
      status: carregamentos.status,
      dataSaida: carregamentos.dataSaida,
      dataGeracaoRoteiro: carregamentos.dataGeracaoRoteiro,
      rotaJson: carregamentos.rotaJson,
      ocupacaoFinal: carregamentos.ocupacaoFinal,
      veiculo: {
        id: vehicles.id,
        descricao: vehicles.descricao,
        comprimentoUtil: vehicles.comprimentoUtil,
        larguraUtil: vehicles.larguraUtil,
        alturaUtil: vehicles.alturaUtil,
        capacidadeKg: vehicles.capacidadeKg,
      }
    })
    .from(carregamentos)
    .leftJoin(vehicles, eq(carregamentos.idVeiculo, vehicles.id))
    .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)))
    .limit(1);

  if (!carregamento) return null;

  // 2. Get Items with Product and Client details
  const items = await db
    .select({
      id: carregamentoItens.id,
      quantidade: carregamentoItens.quantidade,
      ordemDescarga: carregamentoItens.ordemDescarga,
      cliente: {
        id: clientes.id,
        nome: clientes.nome,
        lat: clientes.lat,
        lng: clientes.lng,
      },
      produto: {
        id: products.id,
        descricao: products.descricao,
        sku: products.sku,
        comprimentoUtil: products.comprimentoUtil,
        larguraUtil: products.larguraUtil,
        alturaUtil: products.alturaUtil,
        pesoKg: products.pesoKg,
      }
    })
    .from(carregamentoItens)
    .innerJoin(clientes, eq(carregamentoItens.clienteId, clientes.id))
    .innerJoin(products, eq(carregamentoItens.produtoId, products.id))
    .where(eq(carregamentoItens.carregamentoId, id));

  return {
    ...carregamento,
    items,
  };
}
