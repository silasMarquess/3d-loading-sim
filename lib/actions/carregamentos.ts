"use server";

import { db } from "@/lib/db";
import { carregamentos, carregamentoItens, pedidos, pedidoItens, vehicles, products, clientes } from "@/lib/db/schema";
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
  saldoData?: {
    clienteId: string;
    itens: { produtoId: string; quantidade: number }[];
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
          .set({ status: "em_rota", carregamentoId: novoCarregamento.id, atualizadoEm: new Date() })
          .where(inArray(pedidos.id, data.pedidoIds));
      }

      // 4. Lidar com saldo (itens que não couberam)
      if (data.saldoData && data.saldoData.length > 0 && data.pedidoIds && data.pedidoIds.length > 0) {
        for (const saldo of data.saldoData) {
          const erpIdBase = `SALDO-${Date.now().toString(36).toUpperCase()}-${saldo.clienteId.substring(0,4)}`;
          
          const [novoPedido] = await tx
            .insert(pedidos)
            .values({
              empresaId,
              clienteId: saldo.clienteId,
              erpId: erpIdBase,
              status: "pronto",
              dataEmissao: new Date(),
              observacao: "Gerado automaticamente por sobra de cubagem",
            })
            .returning({ id: pedidos.id });

          const itensToInsert = saldo.itens.map(i => ({
            pedidoId: novoPedido.id,
            produtoId: i.produtoId,
            quantidade: i.quantidade,
          }));
          await tx.insert(pedidoItens).values(itensToInsert);
          
          // Deduzir dos pedidos originais
          for (const sItem of saldo.itens) {
            let qtyToRemove = sItem.quantidade;
            const originalItens = await tx
              .select({ id: pedidoItens.id, quantidade: pedidoItens.quantidade })
              .from(pedidoItens)
              .innerJoin(pedidos, eq(pedidoItens.pedidoId, pedidos.id))
              .where(
                and(
                  inArray(pedidos.id, data.pedidoIds),
                  eq(pedidos.clienteId, saldo.clienteId),
                  eq(pedidoItens.produtoId, sItem.produtoId)
                )
              );
              
            for (const oItem of originalItens) {
              if (qtyToRemove <= 0) break;
              if (oItem.quantidade <= qtyToRemove) {
                qtyToRemove -= oItem.quantidade;
                await tx.delete(pedidoItens).where(eq(pedidoItens.id, oItem.id));
              } else {
                await tx
                  .update(pedidoItens)
                  .set({ quantidade: oItem.quantidade - qtyToRemove })
                  .where(eq(pedidoItens.id, oItem.id));
                qtyToRemove = 0;
              }
            }
          }
        }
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

export async function updateCarregamento(id: string, data: {
  idVeiculo: string;
  rotaJson: any;
  pedidoIds?: string[];
  items: {
    produtoId: string;
    clienteId: string;
    quantidade: number;
    ordemDescarga: number;
  }[];
  saldoData?: {
    clienteId: string;
    itens: { produtoId: string; quantidade: number }[];
  }[];
}) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) {
      throw new Error("Não autenticado");
    }

    return await db.transaction(async (tx) => {
      // 1. Atualizar o carregamento
      await tx
        .update(carregamentos)
        .set({
          idVeiculo: data.idVeiculo,
          rotaJson: data.rotaJson,
        })
        .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)));

      // 2. Deletar os itens antigos e inserir os novos
      await tx.delete(carregamentoItens).where(eq(carregamentoItens.carregamentoId, id));

      if (data.items.length > 0) {
        const itensToInsert = data.items.map((item) => ({
          carregamentoId: id,
          produtoId: item.produtoId,
          clienteId: item.clienteId,
          quantidade: item.quantidade,
          ordemDescarga: item.ordemDescarga,
        }));

        await tx.insert(carregamentoItens).values(itensToInsert);
      }

      // 3. Atualizar pedidos vinculados
      // a) Reseta os pedidos que pertenciam a este carregamento mas não estão mais selecionados
      await tx
        .update(pedidos)
        .set({ status: "pronto", carregamentoId: null, atualizadoEm: new Date() })
        .where(eq(pedidos.carregamentoId, id));

      // b) Vincula os novos pedidos
      if (data.pedidoIds && data.pedidoIds.length > 0) {
        await tx
          .update(pedidos)
          .set({ status: "em_rota", carregamentoId: id, atualizadoEm: new Date() })
          .where(inArray(pedidos.id, data.pedidoIds));
      }

      // 4. Lidar com saldo (itens que não couberam)
      if (data.saldoData && data.saldoData.length > 0 && data.pedidoIds && data.pedidoIds.length > 0) {
        for (const saldo of data.saldoData) {
          const erpIdBase = `SALDO-${Date.now().toString(36).toUpperCase()}-${saldo.clienteId.substring(0,4)}`;
          
          const [novoPedido] = await tx
            .insert(pedidos)
            .values({
              empresaId,
              clienteId: saldo.clienteId,
              erpId: erpIdBase,
              status: "pronto",
              dataEmissao: new Date(),
              observacao: "Gerado automaticamente por sobra de cubagem",
            })
            .returning({ id: pedidos.id });

          const itensToInsert = saldo.itens.map(i => ({
            pedidoId: novoPedido.id,
            produtoId: i.produtoId,
            quantidade: i.quantidade,
          }));
          await tx.insert(pedidoItens).values(itensToInsert);
          
          // Deduzir dos pedidos originais
          for (const sItem of saldo.itens) {
            let qtyToRemove = sItem.quantidade;
            const originalItens = await tx
              .select({ id: pedidoItens.id, quantidade: pedidoItens.quantidade })
              .from(pedidoItens)
              .innerJoin(pedidos, eq(pedidoItens.pedidoId, pedidos.id))
              .where(
                and(
                  inArray(pedidos.id, data.pedidoIds),
                  eq(pedidos.clienteId, saldo.clienteId),
                  eq(pedidoItens.produtoId, sItem.produtoId)
                )
              );
              
            for (const oItem of originalItens) {
              if (qtyToRemove <= 0) break;
              if (oItem.quantidade <= qtyToRemove) {
                qtyToRemove -= oItem.quantidade;
                await tx.delete(pedidoItens).where(eq(pedidoItens.id, oItem.id));
              } else {
                await tx
                  .update(pedidoItens)
                  .set({ quantidade: oItem.quantidade - qtyToRemove })
                  .where(eq(pedidoItens.id, oItem.id));
                qtyToRemove = 0;
              }
            }
          }
        }
      }

      return { success: true, carregamentoId: id };
    });
  } catch (error) {
    console.error("Error updating carregamento:", error);
    return { success: false, error: "Falha ao atualizar o carregamento" };
  }
}

export async function getCarregamentoPedidos(carregamentoId: string) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  
  if (!empresaId) return [];

  const records = await db
    .select({ id: pedidos.id })
    .from(pedidos)
    .where(and(eq(pedidos.carregamentoId, carregamentoId), eq(pedidos.empresaId, empresaId)));

  return records.map(r => r.id);
}

export async function cancelCarregamento(id: string) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) {
      throw new Error("Não autenticado");
    }

    return await db.transaction(async (tx) => {
      // 1. Atualizar o status do carregamento para "cancelado"
      await tx
        .update(carregamentos)
        .set({ status: "cancelado" })
        .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)));

      // 2. Busca os pedidos originais deste carregamento
      const pedidosDoCarregamento = await tx
        .select({ id: pedidos.id })
        .from(pedidos)
        .where(and(eq(pedidos.carregamentoId, id), eq(pedidos.empresaId, empresaId)));

      const pedidoIds = pedidosDoCarregamento.map(p => p.id);

      // 3. Encontra e deleta todos os pedidos de saldo gerados a partir deste carregamento
      if (pedidoIds.length > 0) {
        const pedidosSaldo = await tx
          .select({ id: pedidos.id })
          .from(pedidos)
          .where(
            and(
              eq(pedidos.empresaId, empresaId),
              eq(pedidos.isSaldo, true),
              inArray(pedidos.pedidoOrigemId, pedidoIds)
            )
          );

        if (pedidosSaldo.length > 0) {
          const saldoIds = pedidosSaldo.map(p => p.id);
          // Deleta itens dos saldos (cascade poderia fazer isso, mas fazemos explicitamente para segurança)
          await tx.delete(pedidoItens).where(inArray(pedidoItens.pedidoId, saldoIds));
          // Deleta os pedidos de saldo
          await tx.delete(pedidos).where(inArray(pedidos.id, saldoIds));
        }
      }

      // 4. Liberar os pedidos originais vinculados (voltam para "pronto")
      if (pedidoIds.length > 0) {
        await tx
          .update(pedidos)
          .set({ status: "pronto", carregamentoId: null, atualizadoEm: new Date() })
          .where(inArray(pedidos.id, pedidoIds));
      }

      return { success: true };
    });
  } catch (error) {
    console.error("Error canceling carregamento:", error);
    return { success: false, error: "Falha ao cancelar o carregamento" };
  }
}

export async function iniciarRota(id: string) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) throw new Error("Não autenticado");

    await db
      .update(carregamentos)
      .set({ status: "em_rota", dataSaida: new Date(), updatedAt: new Date() })
      .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)));

    return { success: true };
  } catch (error) {
    console.error("Error starting route:", error);
    return { success: false, error: "Falha ao iniciar a rota" };
  }
}

export async function concluirParada(id: string, stopIndex: number) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) throw new Error("Não autenticado");

    const [carregamento] = await db
      .select({ rotaJson: carregamentos.rotaJson })
      .from(carregamentos)
      .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)))
      .limit(1);

    if (!carregamento || !carregamento.rotaJson) {
      throw new Error("Carregamento ou rota não encontrada");
    }

    const rotaJson = carregamento.rotaJson as any;
    if (rotaJson.stops && rotaJson.stops[stopIndex]) {
      rotaJson.stops[stopIndex].status = "concluido";
    }

    // Verifica se todas as paradas de clientes (excluindo depot) estão concluidas
    const pendingStops = rotaJson.stops?.filter((s: any) => s.id !== "depot" && s.status !== "concluido");
    const isAllCompleted = pendingStops?.length === 0;

    await db.transaction(async (tx) => {
      await tx
        .update(carregamentos)
        .set({ 
          rotaJson,
          status: isAllCompleted ? "concluido" : "em_rota",
          updatedAt: new Date()
        })
        .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)));

      if (isAllCompleted) {
        await tx
          .update(pedidos)
          .set({ status: "concluido", atualizadoEm: new Date() })
          .where(and(eq(pedidos.carregamentoId, id), eq(pedidos.empresaId, empresaId)));
      }
    });

    return { success: true, isAllCompleted };
  } catch (error) {
    console.error("Error concluding stop:", error);
    return { success: false, error: "Falha ao concluir parada" };
  }
}

export async function deleteCarregamento(id: string) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) {
      throw new Error("Não autenticado");
    }

    return await db.transaction(async (tx) => {
      // 1. Busca os pedidos deste carregamento
      const pedidosDoCarregamento = await tx
        .select({ id: pedidos.id })
        .from(pedidos)
        .where(and(eq(pedidos.carregamentoId, id), eq(pedidos.empresaId, empresaId)));

      const pedidoIds = pedidosDoCarregamento.map(p => p.id);

      // 2. Encontra e deleta pedidos de saldo vinculados
      if (pedidoIds.length > 0) {
        const pedidosSaldo = await tx
          .select({ id: pedidos.id })
          .from(pedidos)
          .where(
            and(
              eq(pedidos.empresaId, empresaId),
              eq(pedidos.isSaldo, true),
              inArray(pedidos.pedidoOrigemId, pedidoIds)
            )
          );

        if (pedidosSaldo.length > 0) {
          const saldoIds = pedidosSaldo.map(p => p.id);
          await tx.delete(pedidoItens).where(inArray(pedidoItens.pedidoId, saldoIds));
          await tx.delete(pedidos).where(inArray(pedidos.id, saldoIds));
        }
      }

      // 3. Liberar os pedidos originais vinculados
      if (pedidoIds.length > 0) {
        await tx
          .update(pedidos)
          .set({ status: "pronto", carregamentoId: null, atualizadoEm: new Date() })
          .where(inArray(pedidos.id, pedidoIds));
      }

      // 4. Deletar itens do carregamento
      await tx
        .delete(carregamentoItens)
        .where(eq(carregamentoItens.carregamentoId, id));

      // 5. Deletar o carregamento
      await tx
        .delete(carregamentos)
        .where(and(eq(carregamentos.id, id), eq(carregamentos.empresaId, empresaId)));

      return { success: true };
    });
  } catch (error) {
    console.error("Error deleting carregamento:", error);
    return { success: false, error: "Falha ao deletar o carregamento" };
  }
}



