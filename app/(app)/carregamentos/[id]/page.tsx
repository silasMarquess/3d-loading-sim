"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { getCarregamentoById, cancelCarregamento } from "@/lib/actions/carregamentos";
import { getEmpresaPerfil } from "@/lib/actions/empresa";
import { computePacking } from "@/lib/packing/engine";
import { RouteMap, ClientMapData } from "@/components/maps/RouteMap";
import { Button } from "@/components/ui/button";
import { Package, Truck, Calendar, ArrowLeft, Activity, Box, Map as MapIcon, Cuboid, Edit3, XCircle, Smartphone } from "lucide-react";
import Link from "next/link";

function formatDistance(meters: number) {
  if (meters > 1000) return (meters / 1000).toFixed(1) + " km";
  return Math.round(meters) + " m";
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(date));
}

const statusMap: Record<string, { label: string; bg: string; text: string }> = {
  planejamento: { label: "Em Planejamento", bg: "bg-amber-100", text: "text-amber-800" },
  em_rota: { label: "Em Rota", bg: "bg-blue-100", text: "text-blue-800" },
  concluido: { label: "Concluído", bg: "bg-emerald-100", text: "text-emerald-800" },
  cancelado: { label: "Cancelado", bg: "bg-zinc-100", text: "text-zinc-800" },
};

export default function CarregamentoDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [carregamento, setCarregamento] = useState<any>(null);
  const [empresa, setEmpresa] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isCalculating3D, setIsCalculating3D] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);

  useEffect(() => {
    async function load() {
      const data = await getCarregamentoById(id);
      if (!data) {
        router.push("/carregamentos");
        return;
      }
      setCarregamento(data);
      const emp = await getEmpresaPerfil();
      setEmpresa(emp);
      setLoading(false);
    }
    load();
  }, [id, router]);

  const { routeClients, allMapClients, groupedItems, productsList } = useMemo(() => {
    if (!carregamento) return { routeClients: [], allMapClients: [], groupedItems: {}, productsList: [] };

    const depot: ClientMapData | null = empresa?.lat && empresa?.lng ? {
      id: "depot", nome: "Depósito", lat: Number(empresa.lat), lng: Number(empresa.lng)
    } : null;

    // Build unique clients from items
    const clientsMap = new Map<string, ClientMapData>();
    if (depot) clientsMap.set("depot", depot);

    const productsMap = new Map<string, any>();
    const tempGroupedItems: Record<string, { produtoId: string; quantidade: number; produto: any }[]> = {};

    carregamento.items.forEach((item: any) => {
      if (item.cliente.lat && item.cliente.lng) {
        clientsMap.set(item.cliente.id, {
          id: item.cliente.id,
          nome: item.cliente.nome,
          lat: Number(item.cliente.lat),
          lng: Number(item.cliente.lng),
        });
      }
      
      productsMap.set(item.produto.id, item.produto);

      if (!tempGroupedItems[item.cliente.id]) {
        tempGroupedItems[item.cliente.id] = [];
      }
      tempGroupedItems[item.cliente.id].push({
        produtoId: item.produto.id,
        quantidade: item.quantidade,
        produto: item.produto,
      });
    });

    // Reconstruct ordered clients based on rotaJson
    const rClients: ClientMapData[] = [];
    const rota = carregamento.rotaJson as any;
    if (rota && rota.stops) {
      rota.stops.forEach((stop: any) => {
        const c = clientsMap.get(stop.id);
        if (c) rClients.push(c);
      });
    }

    return {
      routeClients: rClients,
      allMapClients: Array.from(clientsMap.values()),
      groupedItems: tempGroupedItems,
      productsList: Array.from(productsMap.values()),
    };
  }, [carregamento, empresa]);

  const handleOpen3D = () => {
    if (!carregamento || !carregamento.veiculo) return;
    setIsCalculating3D(true);
    
    setTimeout(() => {
      // Formata os items pro computePacking
      const clientItemsFormatted: any = {};
      Object.keys(groupedItems).forEach(clientId => {
        clientItemsFormatted[clientId] = groupedItems[clientId].map(i => ({
          produtoId: i.produtoId,
          quantidade: i.quantidade,
        }));
      });

      const result = computePacking(
        carregamento.veiculo, 
        routeClients, 
        clientItemsFormatted, 
        productsList, 
        "eficiente"
      );

      const viewerData = {
        vehicle: {
          larguraUtil: carregamento.veiculo.larguraUtil,
          alturaUtil: carregamento.veiculo.alturaUtil,
          comprimentoUtil: carregamento.veiculo.comprimentoUtil,
        },
        packed: result.packed,
        unfit: result.unfit,
        occupancy: result.occupancy,
        products: productsList,
        routeClients,
      };

      sessionStorage.setItem("truckViewer3DData", JSON.stringify(viewerData));
      window.open("/visualizacao-3d", "_blank");
      setIsCalculating3D(false);
    }, 50);
  };

  const handleCancelCarregamento = async () => {
    if (confirm("Tem certeza que deseja cancelar este carregamento? Os pedidos voltarão para a mesa de operações.")) {
      setIsCanceling(true);
      const res = await cancelCarregamento(id);
      if (res.success) {
        alert("Carregamento cancelado com sucesso!");
        router.push("/carregamentos");
      } else {
        alert(("error" in res ? res.error : undefined) || "Erro ao cancelar o carregamento.");
        setIsCanceling(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-zinc-50">
        <Activity className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!carregamento) return null;

  const statusInfo = statusMap[carregamento.status] || statusMap.planejamento;
  const rota = carregamento.rotaJson as any;
  const stops = rota?.stops || [];
  const clientStops = stops.filter((s: any) => s.id !== "depot");

  return (
    <div className="flex h-full w-full flex-col bg-zinc-50/50 overflow-hidden">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-6">
        <div className="flex items-center gap-4">
          <Link href="/carregamentos">
            <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-zinc-900">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-xl font-bold text-zinc-900 flex items-center gap-2">
            Detalhes do Carregamento
          </h1>
          <span className={`ml-2 px-2.5 py-1 rounded-full text-xs font-semibold ${statusInfo.bg} ${statusInfo.text}`}>
            {statusInfo.label}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {carregamento.status === "planejamento" && (
            <>
              <Link href={`/carregamentos/${id}/editar`}>
                <Button variant="outline" className="bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 flex items-center gap-2">
                  <Edit3 className="h-4 w-4" />
                  Editar Planejamento
                </Button>
              </Link>
              <Button 
                variant="outline" 
                onClick={handleCancelCarregamento}
                disabled={isCanceling}
                className="bg-white border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 flex items-center gap-2"
              >
                {isCanceling ? <Activity className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                Cancelar Carregamento
              </Button>
            </>
          )}
          <Link href={`/motorista/${id}`} target="_blank">
            <Button 
              className="bg-zinc-900 hover:bg-zinc-800 text-white font-medium shadow-sm flex items-center gap-2"
            >
              <Smartphone className="h-4 w-4" />
              Modo Motorista
            </Button>
          </Link>
          <Button 
            onClick={handleOpen3D} 
            disabled={isCalculating3D || routeClients.length === 0}
            className="bg-orange-600 hover:bg-orange-700 text-white font-medium shadow-sm flex items-center gap-2 disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            {isCalculating3D ? <Activity className="h-4 w-4 animate-spin" /> : <Cuboid className="h-4 w-4" />}
            Ver Cubagem 3D
          </Button>
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6 overflow-hidden flex flex-col">
        <div className="mx-auto w-full max-w-[1400px] h-full flex flex-col lg:flex-row gap-6">
          
          {/* Coluna Esquerda: Informações e Mapa */}
          <div className="flex-1 flex flex-col min-w-0 gap-4 h-full">
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
              <div className="bg-white p-5 rounded-2xl border shadow-sm flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-500">Criado em</p>
                  <p className="font-semibold text-zinc-900">{formatDate(carregamento.dataGeracaoRoteiro)}</p>
                </div>
              </div>
              
              <div className="bg-white p-5 rounded-2xl border shadow-sm flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-500">Veículo</p>
                  <p className="font-semibold text-zinc-900 truncate" title={carregamento.veiculo?.descricao}>
                    {carregamento.veiculo?.descricao || "N/A"}
                  </p>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border shadow-sm flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <MapIcon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-500">Distância Total</p>
                  <p className="font-semibold text-zinc-900">{rota?.distance ? formatDistance(rota.distance) : "--"}</p>
                </div>
              </div>
            </div>

            {/* Mapa da Rota */}
            <div className="bg-white border rounded-2xl shadow-sm overflow-hidden flex flex-col flex-1 min-h-[400px]">
              <div className="p-4 border-b bg-zinc-50/50 flex justify-between items-center shrink-0">
                <h3 className="font-semibold text-zinc-900 flex items-center gap-2">
                  <MapIcon className="h-4 w-4 text-orange-500" /> Rota Traçada
                </h3>
              </div>
              <div className="flex-1 relative bg-zinc-100 min-h-0">
                {allMapClients.length > 0 ? (
                  <RouteMap 
                    clients={allMapClients}
                    selectedClientIds={routeClients.map(c => c.id)}
                    readOnly={true}
                    onRouteCalculated={() => {}}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-zinc-400">
                    Sem coordenadas para exibir
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Coluna Direita: Ordem de Descarga */}
          <div className="w-full lg:w-[400px] xl:w-[450px] bg-white border rounded-2xl shadow-sm overflow-hidden flex flex-col shrink-0 h-full">
            <div className="p-4 border-b bg-zinc-50/50 shrink-0">
              <h3 className="font-semibold text-zinc-900 flex items-center gap-2">
                <Package className="h-4 w-4 text-orange-500" /> 
                Ordem de Descarga ({clientStops.length} Paradas)
              </h3>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {clientStops.map((stop: any, index: number) => {
                const items = groupedItems[stop.id] || [];
                const totalItems = items.reduce((acc, curr) => acc + curr.quantidade, 0);
                const totalPeso = items.reduce((acc, curr) => acc + ((Number(curr.produto.pesoKg) || 0) * curr.quantidade), 0);
                
                return (
                  <div key={stop.id} className="relative pl-6 border-l-2 border-zinc-200 last:border-transparent pb-6 last:pb-0">
                    <div className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-white border-2 border-orange-500"></div>
                    
                    <div className="-mt-1.5">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="text-xs font-bold text-orange-600 mb-0.5">Parada {index + 1}</p>
                          <h4 className="font-semibold text-zinc-900">{stop.nome}</h4>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-2 py-0.5 bg-zinc-100 text-zinc-700 text-[11px] font-bold rounded-md">
                            {totalItems} vol
                          </span>
                          {totalPeso > 0 && (
                            <p className="text-[10px] text-zinc-500 mt-1">{totalPeso.toFixed(1)} kg</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 mt-3">
                        {items.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-zinc-50 border rounded-lg p-2.5">
                            <div className="flex items-center gap-2">
                              <Box className="h-3.5 w-3.5 text-zinc-400" />
                              <span className="text-sm text-zinc-700 font-medium line-clamp-1" title={item.produto.descricao}>
                                {item.produto.descricao}
                              </span>
                            </div>
                            <span className="text-xs font-bold bg-white border px-1.5 py-0.5 rounded text-zinc-600 shrink-0">
                              {item.quantidade}x
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
