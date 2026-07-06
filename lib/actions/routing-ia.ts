"use server";

import { db } from "@/lib/db";
import { 
  carregamentos, 
  carregamentoItens, 
  pedidos, 
  pedidoItens, 
  products, 
  clientes,
  empresas,
  vehicles
} from "@/lib/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { getSession } from "../auth/session";

function getHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (x: number) => x * Math.PI / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + 
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export type ClientStopInfo = {
  clienteId: string;
  nome: string;
  lat: number;
  lng: number;
  totalWeight: number;
  totalVolume: number;
  totalItems: number;
  pedidos: string[];
  itens: { produtoId: string; quantidade: number }[];
};

export type RouteGroup = {
  id: string; // id temporário
  totalWeight: number;
  totalVolume: number;
  distance: number;
  stops: ClientStopInfo[];
};

export async function agruparPedidosPorRegiao(veiculoId: string): Promise<{ success: boolean; data?: RouteGroup[]; error?: string; depot?: { lat: number, lng: number, id: string, nome: string } }> {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    if (!empresaId) throw new Error("Não autenticado");

    // Obter veículo
    const [veiculo] = await db.select().from(vehicles).where(eq(vehicles.id, veiculoId)).limit(1);
    if (!veiculo) throw new Error("Veículo não encontrado");

    const maxWeight = Number(veiculo.capacidadeKg) || Infinity;
    const compV = Number(veiculo.comprimentoUtil) || 0;
    const largV = Number(veiculo.larguraUtil) || 0;
    const altV = Number(veiculo.alturaUtil) || 0;
    const maxVolume = (compV * largV * altV) / 1000000; // m³

    // Obter Depósito (Empresa)
    const [empresa] = await db.select().from(empresas).where(eq(empresas.id, empresaId)).limit(1);
    const depot = {
      id: "depot",
      nome: "Depósito",
      lat: Number(empresa?.lat || 0),
      lng: Number(empresa?.lng || 0)
    };

    if (depot.lat === 0 && depot.lng === 0) {
        throw new Error("A empresa não possui coordenadas cadastradas no perfil. Cadastre para usar a IA.");
    }

    // Obter pedidos prontos
    const pedidosProntos = await db
      .select({
        pedidoId: pedidos.id,
        clienteId: clientes.id,
        clienteNome: clientes.nome,
        clienteLat: clientes.lat,
        clienteLng: clientes.lng,
        produtoId: products.id,
        quantidade: pedidoItens.quantidade,
        pesoKg: products.pesoKg,
        comp: products.comprimentoUtil,
        larg: products.larguraUtil,
        alt: products.alturaUtil
      })
      .from(pedidos)
      .innerJoin(clientes, eq(pedidos.clienteId, clientes.id))
      .innerJoin(pedidoItens, eq(pedidoItens.pedidoId, pedidos.id))
      .innerJoin(products, eq(pedidoItens.produtoId, products.id))
      .where(and(eq(pedidos.empresaId, empresaId), eq(pedidos.status, "pronto")));

    if (pedidosProntos.length === 0) {
      return { success: false, error: "Não há pedidos prontos para simular." };
    }

    // Agrupar por Cliente
    const clientStopsMap = new Map<string, ClientStopInfo>();
    for (const p of pedidosProntos) {
      if (!p.clienteLat || !p.clienteLng) continue;
      
      let stop = clientStopsMap.get(p.clienteId);
      if (!stop) {
        stop = {
          clienteId: p.clienteId,
          nome: p.clienteNome || "Desconhecido",
          lat: Number(p.clienteLat),
          lng: Number(p.clienteLng),
          totalWeight: 0,
          totalVolume: 0,
          totalItems: 0,
          pedidos: [],
          itens: []
        };
        clientStopsMap.set(p.clienteId, stop);
      }

      if (!stop.pedidos.includes(p.pedidoId)) {
        stop.pedidos.push(p.pedidoId);
      }
      
      const existingItem = stop.itens.find(i => i.produtoId === p.produtoId);
      if (existingItem) {
          existingItem.quantidade += p.quantidade;
      } else {
          stop.itens.push({ produtoId: p.produtoId, quantidade: p.quantidade });
      }
      
      const pesoUnid = Number(p.pesoKg) || 0;
      const volUnid = ((Number(p.comp)||0) * (Number(p.larg)||0) * (Number(p.alt)||0)) / 1000000; // m³
      
      stop.totalWeight += pesoUnid * p.quantidade;
      stop.totalVolume += volUnid * p.quantidade;
      stop.totalItems += p.quantidade;
    }

    let unassignedStops = Array.from(clientStopsMap.values());
    if (unassignedStops.length === 0) {
        return { success: false, error: "Nenhum cliente com coordenadas válidas encontrado nos pedidos prontos." };
    }

    // CVRP Nearest Neighbor Heuristic with item count priority
    const resultGroups: RouteGroup[] = [];
    let routeIndex = 1;

    while (unassignedStops.length > 0) {
        // Ordena por quantidade de itens (descrescente)
        // Isso atende à condição do usuário de dar prioridade a pedidos com mais itens
        unassignedStops.sort((a, b) => b.totalItems - a.totalItems);
        
        let currentWeight = 0;
        let currentVolume = 0;
        const orderedStops: ClientStopInfo[] = [];
        let distance = 0;

        // O primeiro cliente da rota é o que tem mais itens
        let seedIndex = 0;
        let nextStop = unassignedStops.splice(seedIndex, 1)[0];
        
        // Adiciona à rota
        currentWeight += nextStop.totalWeight;
        currentVolume += nextStop.totalVolume;
        orderedStops.push(nextStop);
        distance += getHaversineDistance(depot.lat, depot.lng, nextStop.lat, nextStop.lng);

        let currentPos = { lat: nextStop.lat, lng: nextStop.lng };

        // Procura os próximos clientes mais próximos que caibam no veículo
        while (unassignedStops.length > 0) {
            let bestIdx = -1;
            let minDist = Infinity;

            for (let j = 0; j < unassignedStops.length; j++) {
                const candidate = unassignedStops[j];
                // Verifica se cabe (peso) e (se o veiculo tiver volume cadastrado) (volume)
                if (
                    currentWeight + candidate.totalWeight <= maxWeight &&
                    (maxVolume === 0 || currentVolume + candidate.totalVolume <= maxVolume)
                ) {
                    const d = getHaversineDistance(currentPos.lat, currentPos.lng, candidate.lat, candidate.lng);
                    if (d < minDist) {
                        minDist = d;
                        bestIdx = j;
                    }
                }
            }

            if (bestIdx !== -1) {
                // Encontrou um cliente próximo que cabe
                const selected = unassignedStops.splice(bestIdx, 1)[0];
                currentWeight += selected.totalWeight;
                currentVolume += selected.totalVolume;
                orderedStops.push(selected);
                distance += minDist;
                currentPos = { lat: selected.lat, lng: selected.lng };
            } else {
                // Nenhum dos clientes restantes cabe no veículo atual, fecha a rota
                break;
            }
        }

        resultGroups.push({
            id: `temp_route_${routeIndex}`,
            totalWeight: currentWeight,
            totalVolume: currentVolume,
            distance: distance,
            stops: orderedStops,
        });
        routeIndex++;
    }

    return { success: true, data: resultGroups, depot };
  } catch (error: any) {
    console.error("Error grouping AI routes:", error);
    return { success: false, error: error.message || "Falha ao agrupar simulações." };
  }
}

export async function salvarGruposIA(gruposSelecionados: { veiculoId: string, route: RouteGroup, depot: {id: string, nome: string, lat: number, lng: number} }[]) {
  try {
    const session = await getSession();
    const empresaId = session?.empresaId;
    
    if (!empresaId) throw new Error("Não autenticado");

    return await db.transaction(async (tx) => {
      let carregamentosCriados = 0;

      for (const grupoInfo of gruposSelecionados) {
        const { veiculoId, route, depot } = grupoInfo;

        const stopsJson = [{ id: depot.id, nome: depot.nome, lat: depot.lat, lng: depot.lng }];
        for (const stop of route.stops) {
            stopsJson.push({ id: stop.clienteId, nome: stop.nome, lat: stop.lat, lng: stop.lng });
        }

        const rotaJson = {
            stops: stopsJson,
            distance: route.distance
        };

        const [novoCarregamento] = await tx
          .insert(carregamentos)
          .values({
            empresaId,
            idVeiculo: veiculoId,
            status: "planejamento",
            rotaJson: rotaJson,
          })
          .returning({ id: carregamentos.id });

        const carregamentoItensData: any[] = [];
        const pedidosAAtualizar = new Set<string>();

        let ordem = 1;
        for (const stop of route.stops) {
            for (const item of stop.itens) {
                carregamentoItensData.push({
                    carregamentoId: novoCarregamento.id,
                    produtoId: item.produtoId,
                    clienteId: stop.clienteId,
                    quantidade: item.quantidade,
                    ordemDescarga: ordem,
                });
            }
            stop.pedidos.forEach(pId => pedidosAAtualizar.add(pId));
            ordem++;
        }

        if (carregamentoItensData.length > 0) {
            await tx.insert(carregamentoItens).values(carregamentoItensData);
        }

        if (pedidosAAtualizar.size > 0) {
            await tx
              .update(pedidos)
              .set({ status: "em_rota", carregamentoId: novoCarregamento.id, atualizadoEm: new Date() })
              .where(inArray(pedidos.id, Array.from(pedidosAAtualizar)));
        }

        carregamentosCriados++;
      }

      return { success: true, count: carregamentosCriados };
    });

  } catch (error: any) {
    console.error("Error saving AI routes:", error);
    return { success: false, error: error.message || "Falha ao salvar carregamentos." };
  }
}
