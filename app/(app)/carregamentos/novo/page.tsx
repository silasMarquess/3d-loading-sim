"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { RouteMap, ClientMapData } from "@/components/maps/RouteMap";
import { getClients } from "@/lib/actions/clients";
import { getProducts } from "@/lib/actions/products";
import { getVehicles } from "@/lib/actions/vehicles";
import { createCarregamento } from "@/lib/actions/carregamentos";
import { getPedidos, resolverErroPedido } from "@/lib/actions/pedidos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash, ArrowLeft, ArrowRight, Save, Box, ChevronDown, ChevronUp, Package, Loader2, CheckCircle2, AlertTriangle, Route as RouteIcon, User, HelpCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { computePacking, PackingResult, PackingMode, PACKING_MODES } from "@/lib/packing/engine";
import { LoadingSequencePanel } from "@/components/visualization/LoadingSequencePanel";

interface LoadingItem {
  produtoId: string;
  quantidade: number;
}

interface ClientItems {
  [clientId: string]: LoadingItem[];
}

type PedidoInfo = {
  id: string;
  erpId: string;
  status: string | null;
  dataEmissao: Date | null;
  clienteNome: string | null;
  clienteErpId: string | null;
  errosJson: any;
  totalItens: number;
  itens: {
    id: string;
    produtoErpCodigo: string | null;
    produtoErpDescricao: string | null;
    quantidade: number;
    produtoId: string | null;
  }[];
  cliente: {
    id: string;
    nome: string;
    lat: string | null;
    lng: string | null;
  } | null;
};

// ─── DIALOG DE SELEÇÃO DE PRODUTOS ──────────────────────────────────────────

const ProductDialog = ({
  client,
  products,
  clientItems,
  handleAddItem,
  handleRemoveItem,
}: any) => {
  const [activeTab, setActiveTab] = React.useState<"all" | "selected">("all");
  const [search, setSearch] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 10;

  const items = clientItems[client.id] || [];
  const hasItems = items.length > 0;

  const filteredProducts = React.useMemo(() => {
    return products.filter((p: any) => 
      p.descricao.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()))
    );
  }, [products, search]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" className="w-full" />}>
        <Plus className="mr-2 size-4" /> Adicionar Produtos
      </DialogTrigger>
      <DialogContent
        className="w-full overflow-hidden bg-white p-0"
        style={{ maxWidth: "1000px", height: "80vh" }}
      >
        <div className="flex flex-col h-full overflow-hidden">
          <DialogHeader className="flex flex-col space-y-4 p-4 pb-4 border-b shrink-0">
            <DialogTitle className="text-xl">
              Produtos para {client.nome}
            </DialogTitle>
            <div className="flex border-b">
              <button
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "all" ? "border-orange-600 text-orange-600" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab("all")}
              >
                Todos os Produtos
              </button>
              <button
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === "selected" ? "border-orange-600 text-orange-600" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab("selected")}
              >
                Selecionados
                {hasItems && (
                  <span className="bg-orange-100 text-orange-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                    {items.reduce(
                      (acc: number, item: any) => acc + item.quantidade,
                      0,
                    )}
                  </span>
                )}
              </button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col p-4 space-y-4">
            {activeTab === "all" && (
              <div className="shrink-0">
                <Input 
                  placeholder="Pesquisar por descrição ou SKU..." 
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-1 text-zinc-800">
              {activeTab === "all" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {paginatedProducts.map((p: any) => {
                      const currentQty =
                        clientItems[client.id]?.find((i: any) => i.produtoId === p.id)
                          ?.quantidade || 0;
                      return (
                        <div
                          key={p.id}
                          className="group relative overflow-hidden rounded-xl border bg-white p-4 transition-all hover:shadow-lg cursor-pointer flex flex-col justify-between"
                          onClick={() => handleAddItem(client.id, p.id, 1)}
                        >
                          <div>
                            <div className="flex items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                                <Box className="size-5" />
                              </div>
                              <div className="flex-1">
                                <h3
                                  className="font-semibold text-zinc-900 line-clamp-2"
                                  title={p.descricao}
                                >
                                  {p.descricao}
                                </h3>
                                {p.sku && (
                                  <p className="text-xs text-zinc-500 mt-1">
                                    Ref: {p.sku}
                                  </p>
                                )}
                                {p.pesoKg && (
                                  <p className="text-xs text-zinc-500">
                                    Peso: {p.pesoKg} kg
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">
                              {p.comprimentoUtil}x{p.larguraUtil}x{p.alturaUtil} cm
                            </span>
                            {currentQty > 0 ? (
                              <span className="bg-orange-500 text-white font-bold text-xs px-2.5 py-1 rounded-lg">
                                {currentQty} un
                              </span>
                            ) : (
                              <span className="text-xs text-orange-600 font-semibold group-hover:underline">
                                Adicionar +
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex justify-center gap-2 mt-6">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => p - 1)}
                      >
                        Anterior
                      </Button>
                      <span className="flex items-center text-sm text-muted-foreground px-2">
                        Página {currentPage} de {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                      >
                        Próxima
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  {items.length === 0 ? (
                    <div className="text-center p-8 text-muted-foreground">
                      Nenhum produto selecionado ainda.
                    </div>
                  ) : (
                    items.map((item: any, idx: number) => {
                      const p = products.find((prod: any) => prod.id === item.produtoId);
                      return (
                        <div
                          key={idx}
                          className="flex justify-between items-center bg-zinc-50 p-3 rounded-lg border"
                        >
                          <div>
                            <span className="font-semibold text-zinc-900">{p?.descricao}</span>
                            <span className="text-xs text-zinc-500 ml-2">
                              ({p?.comprimentoUtil}x{p?.larguraUtil}x{p?.alturaUtil} cm)
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-orange-600">
                              Qtd: {item.quantidade} un
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              onClick={() => handleRemoveItem(client.id, idx)}
                            >
                              <Trash className="size-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ─── CONTEÚDO PRINCIPAL DO WORKSPACE UNIFICADO ──────────────────────────────

function NovoCarregamentoContent() {
  const router = useRouter();
  const [isRestored, setIsRestored] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  // Dados Básicos do Catálogo
  const [clients, setClients] = useState<ClientMapData[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);

  // Dados da Mesa de Operações (Pedidos Pendentes)
  const [ordersList, setOrdersList] = useState<PedidoInfo[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Roteirização e Cubagem
  const [selectedVehicle, setSelectedVehicle] = useState<string>("");
  const [routeClients, setRouteClients] = useState<ClientMapData[]>([]);
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [openClients, setOpenClients] = useState<Record<string, boolean>>({});
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [clientItems, setClientItems] = useState<ClientItems>({});

  // 3D Packing Simulation
  const [packingResult, setPackingResult] = useState<PackingResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [packingMode, setPackingMode] = useState<PackingMode>("eficiente");

  // Mapeamento De-Para Modal
  const [selectedPedido, setSelectedPedido] = useState<PedidoInfo | null>(null);
  const [resClienteId, setResClienteId] = useState<string>("");
  const [resItens, setResItens] = useState<Record<string, string>>({});
  const [isResolving, setIsResolving] = useState(false);

  // ─── CARGA INICIAL DOS DADOS ──────────────────────────────────────────────

  useEffect(() => {
    const load = async () => {
      const allClients = await getClients();
      const allClientsMapped = allClients
        .filter((c) => c.lat && c.lng)
        .map((c) => ({
          id: c.id,
          nome: c.nome,
          lat: c.lat!,
          lng: c.lng!,
        }));
      setClients(allClientsMapped);

      const prods = await getProducts();
      setProducts(prods);

      const vecs = await getVehicles();
      setVehicles(vecs);

      const peds = await getPedidos();
      setOrdersList(peds);

      // Restaura do sessionStorage se existir
      const saved = sessionStorage.getItem("novoCarregamentoState");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.step) setStep(parsed.step);
          if (parsed.selectedVehicle) setSelectedVehicle(parsed.selectedVehicle);
          if (parsed.routeClients) setRouteClients(parsed.routeClients);
          if (parsed.totalDistance) setTotalDistance(parsed.totalDistance);
          if (parsed.clientItems) setClientItems(parsed.clientItems);
          if (parsed.packingResult) setPackingResult(parsed.packingResult);
          if (parsed.packingMode) setPackingMode(parsed.packingMode);
          if (parsed.openClients) setOpenClients(parsed.openClients);
          if (parsed.selectedClientIds) setSelectedClientIds(parsed.selectedClientIds);
        } catch (e) {
          console.error("Error loading state", e);
        }
      }
      setIsRestored(true);
    };
    load();
  }, []);

  // Salva no sessionStorage em tempo real
  useEffect(() => {
    if (!isRestored) return;
    const stateToSave = {
      step,
      selectedVehicle,
      routeClients,
      totalDistance,
      clientItems,
      packingResult,
      packingMode,
      openClients,
      selectedClientIds,
    };
    sessionStorage.setItem("novoCarregamentoState", JSON.stringify(stateToSave));
  }, [step, selectedVehicle, routeClients, totalDistance, clientItems, packingResult, packingMode, openClients, selectedClientIds, isRestored]);

  // ─── MEMOS DE ROTAS E CLIENTES ──────────────────────────────────────────

  // Todos os clientes válidos para plotar no mapa
  const allMapClients = useMemo(() => {
    const unique = new Map<string, ClientMapData>();
    ordersList.forEach(p => {
      if (p.cliente?.lat && p.cliente?.lng) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome,
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });
    return Array.from(unique.values());
  }, [ordersList]);

  // Pedidos prontos selecionados
  const selectedReadyOrders = useMemo(() => {
    return ordersList.filter(p => selectedIds.has(p.id) && p.status === "pronto");
  }, [ordersList, selectedIds]);

  // Clientes da rota selecionada, otimizada via TSP (Vizinho Mais Próximo)
  const selectedClients = useMemo(() => {
    const unique = new Map<string, ClientMapData>();
    selectedReadyOrders.forEach(p => {
      if (p.cliente?.lat && p.cliente?.lng) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome,
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });
    const list = Array.from(unique.values());

    if (list.length <= 1) return list;

    // Algoritmo TSP Heurístico
    const unvisited = [...list];
    const ordered: ClientMapData[] = [];
    let current = unvisited.shift()!;
    ordered.push(current);

    while (unvisited.length > 0) {
      let nearestIdx = 0;
      let minDistance = Infinity;

      for (let i = 0; i < unvisited.length; i++) {
        const dist = Math.sqrt(
          Math.pow(current.lat - unvisited[i].lat, 2) +
          Math.pow(current.lng - unvisited[i].lng, 2)
        );
        if (dist < minDistance) {
          minDistance = dist;
          nearestIdx = i;
        }
      }

      current = unvisited.splice(nearestIdx, 1)[0];
      ordered.push(current);
    }

    return ordered;
  }, [selectedReadyOrders]);

  // Sincroniza os IDs dos clientes selecionados para o mapa
  const activeRouteClientIds = useMemo(() => {
    return selectedClients.map(c => c.id);
  }, [selectedClients]);

  // ─── CALLBACKS E AÇÕES ──────────────────────────────────────────────────

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleRouteCalculated = useCallback((ordered: ClientMapData[], dist: number) => {
    setTotalDistance(dist);
  }, []);

  const handleSelectedClientIdsChange = useCallback((newIds: string[]) => {
    const next = new Set<string>();
    ordersList.forEach(p => {
      if (p.status === "pronto" && p.cliente && newIds.includes(p.cliente.id)) {
        next.add(p.id);
      }
    });
    setSelectedIds(next);
  }, [ordersList]);

  // Transição Inline para o Passo 2
  const handleProceedToStep2 = () => {
    if (selectedIds.size === 0 || !selectedVehicle) return;

    // 1. Mapeia a rota de clientes
    const routeClientsMapped = selectedClients.map((c, index) => ({
      id: c.id,
      nome: c.nome,
      lat: c.lat,
      lng: c.lng,
      ordemVisita: index + 1,
    }));
    setRouteClients(routeClientsMapped);
    setSelectedClientIds(routeClientsMapped.map(c => c.id));

    // 2. Agrupa os itens
    const itemsMap: Record<string, LoadingItem[]> = {};
    selectedReadyOrders.forEach(order => {
      if (order.cliente) {
        const cId = order.cliente.id;
        if (!itemsMap[cId]) itemsMap[cId] = [];

        order.itens.forEach(item => {
          if (item.produtoId) {
            const existing = itemsMap[cId].find(i => i.produtoId === item.produtoId);
            if (existing) {
              existing.quantidade += item.quantidade;
            } else {
              itemsMap[cId].push({ produtoId: item.produtoId, quantidade: item.quantidade });
            }
          }
        });
      }
    });
    setClientItems(itemsMap as any);

    // 3. Abre os accordions
    const expanded: Record<string, boolean> = {};
    routeClientsMapped.forEach(c => { expanded[c.id] = true; });
    setOpenClients(expanded);

    // 4. Salva o passo
    setStep(2);
  };

  const toggleClient = (clientId: string) => {
    setOpenClients(prev => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  const handleAddItem = (clientId: string, produtoId: string, quantidade: number) => {
    if (!produtoId || quantidade <= 0) return;
    setClientItems(prev => {
      const items = prev[clientId] || [];
      const existingIdx = items.findIndex(i => i.produtoId === produtoId);
      if (existingIdx >= 0) {
        const next = [...items];
        next[existingIdx].quantidade += quantidade;
        return { ...prev, [clientId]: next };
      }
      return { ...prev, [clientId]: [...items, { produtoId, quantidade }] };
    });
  };

  const handleRemoveItem = (clientId: string, index: number) => {
    setClientItems(prev => {
      const next = [...(prev[clientId] || [])];
      next.splice(index, 1);
      return { ...prev, [clientId]: next };
    });
  };

  const handleGenerateVisualization = () => {
    setIsCalculating(true);
    setTimeout(() => {
      const vehicle = vehicles.find((v) => v.id === selectedVehicle);
      if (!vehicle || routeClients.length === 0) {
        setPackingResult({ packed: [], unfit: [], occupancy: 0, totalVolumePacked: 0, vehicleVolume: 0, totalWeightPacked: 0, weightLimitExceeded: false });
      } else {
        const result = computePacking(vehicle, routeClients, clientItems, products, packingMode);
        setPackingResult(result);

        const viewerData = {
          vehicle: {
            larguraUtil: vehicle.larguraUtil,
            alturaUtil: vehicle.alturaUtil,
            comprimentoUtil: vehicle.comprimentoUtil,
          },
          packed: result.packed,
          unfit: result.unfit,
          occupancy: result.occupancy,
          products,
          routeClients,
        };
        sessionStorage.setItem("truckViewer3DData", JSON.stringify(viewerData));
        window.open("/visualizacao-3d", "_blank");
      }
      setIsCalculating(false);
    }, 50);
  };

  const handleSave = async () => {
    if (!selectedVehicle) {
      alert("Selecione um veículo.");
      return;
    }
    setIsSaving(true);

    const items: any[] = [];
    routeClients.forEach((client, index) => {
      const cItems = clientItems[client.id] || [];
      cItems.forEach((item) => {
        items.push({
          produtoId: item.produtoId,
          clienteId: client.id,
          quantidade: item.quantidade,
          ordemDescarga: index + 1,
        });
      });
    });

    if (items.length === 0) {
      alert("Adicione pelo menos um item.");
      setIsSaving(false);
      return;
    }

    const payload = {
      idVeiculo: selectedVehicle,
      rotaJson: {
        distance: totalDistance,
        stops: routeClients.map((c) => ({ id: c.id, nome: c.nome })),
      },
      items,
    };

    const res = await createCarregamento(payload);

    if (res.success) {
      alert("Carregamento criado com sucesso!");
      sessionStorage.removeItem("novoCarregamentoState");
      sessionStorage.removeItem("truckViewer3DData");
      router.push("/carregamentos");
    } else {
      alert(("error" in res ? res.error : undefined) || "Erro ao salvar carregamento.");
    }
    setIsSaving(false);
  };

  const handleCancel = () => {
    if (confirm("Cancelar carregamento? Todos os dados serão perdidos.")) {
      sessionStorage.removeItem("novoCarregamentoState");
      sessionStorage.removeItem("truckViewer3DData");
      setStep(1);
      setSelectedIds(new Set());
      setSelectedClientIds([]);
      setRouteClients([]);
      setClientItems({});
      setTotalDistance(0);
      setPackingResult(null);
      setSelectedVehicle("");
    }
  };

  // Abre modal de resolução preenchendo os estados iniciais
  const handleOpenResolution = (pedido: PedidoInfo) => {
    setSelectedPedido(pedido);
    setResClienteId(pedido.cliente?.id || "");
    const initialItens: Record<string, string> = {};
    pedido.itens.forEach(item => {
      if (item.produtoId) {
        initialItens[item.id] = item.produtoId;
      }
    });
    setResItens(initialItens);
  };

  const handleSaveResolution = async () => {
    if (!selectedPedido) return;
    setIsResolving(true);

    const itensMapeados = Object.entries(resItens).map(([itemId, produtoId]) => ({
      itemId,
      produtoId,
    }));

    const res = await resolverErroPedido(selectedPedido.id, resClienteId || null, itensMapeados);

    if (res.success) {
      setOrdersList(prev =>
        prev.map(p => {
          if (p.id === selectedPedido.id) {
            const mappedCliente = clients.find(c => c.id === resClienteId) || null;
            const updatedItens = p.itens.map(item => ({
              ...item,
              produtoId: resItens[item.id] || item.produtoId,
            }));
            const totalFaltantes = updatedItens.filter(i => !i.produtoId).length;
            const temCliente = !!mappedCliente;
            const isPronto = temCliente && totalFaltantes === 0;

            return {
              ...p,
              clienteId: resClienteId || null,
              cliente: mappedCliente ? { ...mappedCliente, lat: String(mappedCliente.lat), lng: String(mappedCliente.lng) } : null,
              itens: updatedItens,
              status: isPronto ? "pronto" : "com_erros",
              errosJson: isPronto ? null : p.errosJson,
            } as any;
          }
          return p;
        })
      );
      setSelectedPedido(null);
    } else {
      alert("Erro ao casar dados: " + res.error);
    }
    setIsResolving(false);
  };

  // ─── RENDERS DOS PASSOS ─────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-4rem)] w-full overflow-hidden bg-zinc-50 relative">
      
      {step === 1 ? (
        <>
          {/* PASSO 1 ESQUERDA: Mesa de Operações (Pedidos) */}
          <div className="w-1/3 flex flex-col border-r bg-white h-full shadow-sm z-10">
            <div className="p-4 border-b space-y-4">
              <div>
                <h1 className="text-xl font-bold text-zinc-900 tracking-tight">Mesa de Operações</h1>
                <p className="text-sm text-zinc-500">Mapeamento de Rotas e Cubagem 3D</p>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  className="w-full bg-zinc-900 text-white hover:bg-zinc-800"
                  onClick={() => setSelectedIds(new Set(ordersList.filter(p => p.status === "pronto").map(p => p.id)))}
                >
                  Selecionar Prontos
                </Button>
                <Button 
                  className="w-full bg-orange-500 text-white hover:bg-orange-600 shadow-orange-500/20 shadow-lg"
                  disabled={selectedIds.size === 0 || !selectedVehicle}
                  onClick={handleProceedToStep2}
                  style={{ backgroundColor: (selectedIds.size > 0 && selectedVehicle) ? '#f97316' : '#fdba74', color: 'white' }}
                >
                  <RouteIcon className="w-4 h-4 mr-2" />
                  Cubagem 3D ({selectedIds.size})
                </Button>
              </div>

              {selectedIds.size > 0 && (
                <div className="space-y-2 pt-3 border-t">
                  <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block">
                    Selecione o Veículo para Cubagem:
                  </label>
                  <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                    <SelectTrigger className="w-full bg-white border border-zinc-200">
                      <SelectValue placeholder="-- Selecione o Caminhão --" />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      {vehicles.map(v => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.descricao} {v.capacidadeKg ? `(${Number(v.capacidadeKg)} kg)` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {selectedIds.size > 0 && totalDistance > 0 && (
                <div className="bg-orange-50/50 border border-orange-100 p-3 rounded-xl space-y-1 text-xs">
                  <p className="font-semibold text-orange-800">Resumo do Percurso Ativo</p>
                  <p className="text-zinc-600">Distância Total: <strong>{(totalDistance / 1000).toFixed(2)} km</strong></p>
                  <p className="text-zinc-600">Destinos: <strong>{selectedClients.length} paradas</strong></p>
                </div>
              )}
            </div>

            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {ordersList.length === 0 && (
                  <div className="text-center p-8 text-zinc-400">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    Nenhum pedido sincronizado ainda.
                  </div>
                )}
                {ordersList.map(pedido => {
                  const isReady = pedido.status === "pronto";
                  const isSelected = selectedIds.has(pedido.id);
                  
                  return (
                    <div 
                      key={pedido.id}
                      onClick={() => isReady ? toggleSelection(pedido.id) : handleOpenResolution(pedido)}
                      className={`p-4 border rounded-xl shadow-xs transition-all duration-200 hover:shadow-md hover:scale-[1.01] active:scale-[0.99] cursor-pointer ${
                        isReady 
                          ? isSelected 
                            ? "border-orange-500 bg-orange-50 ring-1 ring-orange-500" 
                            : "border-zinc-200 hover:border-orange-300 hover:bg-orange-50/50"
                          : "border-red-200 bg-red-50/10 hover:border-red-300 hover:bg-red-50/20"
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-semibold text-zinc-900 text-sm">
                          Pedido #{pedido.erpId}
                        </span>
                        {isReady ? (
                          <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200"><CheckCircle2 className="w-3 h-3 mr-1"/> Pronto</Badge>
                        ) : (
                          <Badge variant="destructive" className="bg-red-100 text-red-700 hover:bg-red-100 border-red-200"><AlertTriangle className="w-3 h-3 mr-1"/> Incompleto</Badge>
                        )}
                      </div>
                      
                      <div className="space-y-1 text-sm text-zinc-600">
                        <div className="flex items-center">
                          <User className="w-3.5 h-3.5 mr-2 opacity-70" />
                          {pedido.cliente?.nome || pedido.clienteNome || "Cliente Desconhecido"}
                        </div>
                        <div className="flex items-center">
                          <Package className="w-3.5 h-3.5 mr-2 opacity-70" />
                          {pedido.totalItens} volumes para entrega
                        </div>
                        {!isReady && (
                          <p className="text-xs text-red-500 font-medium mt-1 flex items-center gap-1">
                            <HelpCircle className="size-3" /> Clique para resolver casamento de dados
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>

          {/* PASSO 1 DIREITA: Mapa Roteirizador */}
          <div className="w-2/3 relative h-full bg-zinc-100">
            <RouteMap
              clients={allMapClients}
              onRouteCalculated={handleRouteCalculated}
              readOnly={false}
              selectedClientIds={activeRouteClientIds}
              onSelectedClientIdsChange={handleSelectedClientIdsChange}
            />
          </div>
        </>
      ) : (
        <>
          {/* PASSO 2 ESQUERDA: Accordions de Produtos por Cliente */}
          <div className="w-1/2 flex flex-col border-r bg-white h-full shadow-sm z-10">
            <div className="p-4 border-b flex justify-between items-center bg-zinc-50 shrink-0">
              <div>
                <h1 className="text-lg font-bold text-zinc-900">2. Planejamento de Produtos</h1>
                <p className="text-xs text-zinc-500">Valide os produtos a serem carregados</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStep(1)} className="text-xs">
                <ArrowLeft className="mr-1.5 size-3.5" /> Voltar ao Mapa
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4 bg-zinc-50/50">
              <div className="space-y-4">
                {routeClients.map((client, index) => {
                  const items = clientItems[client.id] || [];
                  const isOpen = openClients[client.id] ?? true;
                  const totalQty = items.reduce((acc, i) => acc + i.quantidade, 0);
                  const totalVolume = items.reduce((acc, item) => {
                    const p = products.find(pr => pr.id === item.produtoId);
                    if (!p?.comprimentoUtil || !p?.larguraUtil || !p?.alturaUtil) return acc;
                    return acc + (Number(p.comprimentoUtil) * Number(p.larguraUtil) * Number(p.alturaUtil) / 1000000) * item.quantidade;
                  }, 0);

                  return (
                    <div
                      key={client.id}
                      className="border rounded-xl bg-white shadow-sm relative overflow-hidden transition-all"
                    >
                      <div className="absolute top-0 left-0 w-1 h-full bg-orange-500"></div>
                      
                      <button
                        className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-50 transition-colors text-left"
                        onClick={() => toggleClient(client.id)}
                      >
                        <div className="flex items-center gap-3">
                          <span className="bg-orange-100 text-orange-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                            Parada {index + 1}
                          </span>
                          <h3 className="font-bold text-sm text-zinc-900">{client.nome}</h3>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {items.length > 0 && (
                            <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                              <span className="flex items-center gap-0.5">
                                <Package className="size-3" /> {totalQty} un
                              </span>
                              <span>•</span>
                              <span>{totalVolume.toFixed(3)} m³</span>
                            </div>
                          )}
                          {items.length === 0 && (
                            <span className="text-[11px] text-zinc-400 italic">Sem produtos</span>
                          )}
                          {isOpen ? <ChevronUp className="size-4 text-zinc-400" /> : <ChevronDown className="size-4 text-zinc-400" />}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-4 space-y-3 border-t pt-3">
                          {items.length > 0 && (
                            <ul className="space-y-1.5 mt-2">
                              {items.map((item, i) => {
                                const product = products.find((p) => p.id === item.produtoId);
                                const vol = product?.comprimentoUtil && product?.larguraUtil && product?.alturaUtil
                                  ? ((Number(product.comprimentoUtil) * Number(product.larguraUtil) * Number(product.alturaUtil)) / 1000000) * item.quantidade
                                  : null;

                                return (
                                  <li
                                    key={i}
                                    className="flex justify-between items-center text-xs bg-zinc-50 px-3 py-2 rounded-lg"
                                  >
                                    <div>
                                      <span className="font-medium text-zinc-900">{product?.descricao}</span>
                                      {vol !== null && (
                                        <span className="text-[10px] text-zinc-500 ml-1.5">
                                          {vol.toFixed(3)} m³
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                      <span className="font-bold text-orange-600">Qtd: {item.quantidade}</span>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 text-destructive hover:bg-destructive/10"
                                        onClick={() => handleRemoveItem(client.id, i)}
                                      >
                                        <Trash className="size-3" />
                                      </Button>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          <div className="flex justify-end pt-1">
                            <ProductDialog
                              client={client}
                              products={products}
                              clientItems={clientItems}
                              handleAddItem={handleAddItem}
                              handleRemoveItem={handleRemoveItem}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>

          {/* PASSO 2 DIREITA: Cubagem & Simulação 3D */}
          <div className="w-1/2 flex flex-col p-6 overflow-y-auto bg-zinc-50 h-full justify-between">
            <div className="space-y-5 flex-1 min-h-0 flex flex-col">
              {!packingResult ? (
                <div className="flex flex-col items-center justify-center flex-1 border border-dashed border-zinc-300 rounded-xl bg-white p-6 text-center space-y-4">
                  <Package className="size-10 text-zinc-300" />
                  <div>
                    <h3 className="font-bold text-base text-zinc-900">Cubagem e Packing 3D</h3>
                    <p className="text-xs text-zinc-500 mb-4 max-w-[320px] mx-auto">
                      Defina os produtos à esquerda e escolha a heurística de empilhamento para gerar a cubagem virtual do baú.
                    </p>
                  </div>
                  
                  {/* Seletor de Modo */}
                  <div className="space-y-2 w-full max-w-[400px]">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">
                      Modo de Cubagem 3D
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.entries(PACKING_MODES) as [PackingMode, typeof PACKING_MODES[PackingMode]][]).map(([key, mode]) => (
                        <button
                          key={key}
                          onClick={() => setPackingMode(key)}
                          className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 text-center transition-all cursor-pointer ${
                            packingMode === key
                              ? "border-orange-500 bg-orange-50"
                              : "border-zinc-200 bg-white hover:border-zinc-300"
                          }`}
                        >
                          <span className="text-base">{mode.icon}</span>
                          <span className={`text-[10px] font-bold ${packingMode === key ? "text-orange-600" : "text-zinc-700"}`}>
                            {mode.label}
                          </span>
                          <span className="text-[9px] text-zinc-400 leading-tight">{mode.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <Button 
                    size="lg" 
                    className="w-full max-w-[400px] bg-orange-500 hover:bg-orange-600 text-white font-semibold"
                    onClick={handleGenerateVisualization}
                    disabled={isCalculating}
                    style={{ backgroundColor: '#f97316' }}
                  >
                    {isCalculating ? "Calculando..." : "Calcular Otimização 3D"}
                  </Button>
                </div>
              ) : (
                <div className="h-full flex flex-col gap-4 flex-1 min-h-0">
                  <div className="flex justify-between items-center bg-white p-3 rounded-lg border shrink-0">
                     <span className="text-xs font-semibold text-zinc-800">Cubagem Calculada com Sucesso</span>
                     <Button variant="outline" size="sm" onClick={handleGenerateVisualization} disabled={isCalculating} className="text-xs h-8">
                        {isCalculating ? "Recalculando..." : "Recalcular Otimização"}
                     </Button>
                  </div>
                  
                  {/* Sequence Loading Panel */}
                  <div className="flex-1 min-h-0 bg-white rounded-lg border p-4 shadow-sm">
                    <LoadingSequencePanel
                      packed={packingResult.packed}
                      unfit={packingResult.unfit}
                      vehicleCapacityKg={Number(vehicles.find((v) => v.id === selectedVehicle)?.capacidadeKg) || undefined}
                    />
                  </div>

                  {/* 3D Viewer Panel Link */}
                  <div className="bg-orange-50 border border-orange-100 p-4 rounded-xl flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-xl shrink-0">
                        📦
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-orange-950">Visualização 3D Gerada</h4>
                        <p className="text-[10px] text-orange-800">
                          {packingResult.packed.length} volumes empilhados | Ocupação: {packingResult.occupancy.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white border-orange-200 text-orange-700 hover:bg-orange-100 text-xs"
                      onClick={() => {
                        const vehicle = vehicles.find((v) => v.id === selectedVehicle);
                        if (vehicle && packingResult) {
                          const viewerData = {
                            vehicle: {
                              larguraUtil: vehicle.larguraUtil,
                              alturaUtil: vehicle.alturaUtil,
                              comprimentoUtil: vehicle.comprimentoUtil,
                            },
                            packed: packingResult.packed,
                            unfit: packingResult.unfit,
                            occupancy: packingResult.occupancy,
                          };
                          sessionStorage.setItem("truckViewer3DData", JSON.stringify(viewerData));
                          window.open("/visualizacao-3d", "_blank");
                        }
                      }}
                    >
                      Abrir Tela 3D ↗
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Step Actions */}
            <div className="flex justify-between items-center pt-4 border-t mt-4 shrink-0">
              <Button
                variant="outline"
                className="text-zinc-500 hover:text-red-500 hover:bg-red-50"
                onClick={handleCancel}
                disabled={isSaving}
              >
                Cancelar
              </Button>
              <Button
                className="bg-orange-600 hover:bg-orange-700 text-white font-semibold"
                onClick={handleSave}
                disabled={isSaving}
                style={{ backgroundColor: '#ea580c' }}
              >
                <Save className="mr-2 size-4" />{" "}
                {isSaving ? "Salvando..." : "Salvar Carregamento"}
              </Button>
            </div>
          </div>
        </>
      )}

      {/* MODAL CASAMENTO DE DADOS (DE-PARA) */}
      <Dialog open={!!selectedPedido} onOpenChange={(open) => !open && setSelectedPedido(null)}>
        <DialogContent className="max-w-[550px] w-[95%] max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border p-6 overflow-hidden text-zinc-800">
          <DialogHeader className="mb-4 shrink-0">
            <DialogTitle className="text-lg font-bold text-zinc-900">
              Mesa de Casamento de Dados — Pedido #{selectedPedido?.erpId}
            </DialogTitle>
            <DialogDescription className="text-sm text-zinc-500">
              O ERP enviou identificações incompatíveis. Associe o cliente e produtos aos registros corretos do seu catálogo.
            </DialogDescription>
          </DialogHeader>

          {selectedPedido && (
            <div className="flex flex-col flex-1 overflow-hidden space-y-4 min-h-0">
              <div className="flex-1 overflow-y-auto pr-2 space-y-6 min-h-0 py-1">
                
                {/* Seção Cliente */}
                <div className="bg-zinc-50 p-4 rounded-xl border space-y-3 shrink-0">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Identificação do Cliente no ERP</h4>
                    <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                      Origem ERP
                    </Badge>
                  </div>
                  <div className="space-y-1 text-sm text-zinc-700">
                    <p><strong>Nome/Razão Social:</strong> {selectedPedido.clienteNome || "Não enviado"}</p>
                    <p><strong>Código ERP:</strong> <code className="bg-zinc-200 px-1.5 py-0.5 rounded text-xs">{selectedPedido.clienteErpId || "N/A"}</code></p>
                  </div>
                  
                  <div className="pt-2">
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5">
                      Selecione o Cliente correspondente no seu Catálogo:
                    </label>
                    <Select value={resClienteId} onValueChange={setResClienteId}>
                      <SelectTrigger className="w-full bg-white border border-zinc-200">
                        <SelectValue placeholder="Pesquisar cliente..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px] bg-white">
                        {clients.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Seção Produtos */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Mapear Itens do Pedido ({selectedPedido.itens.length})</h4>
                  
                  <div className="space-y-4">
                    {selectedPedido.itens.map((item, idx) => {
                      return (
                        <div key={item.id} className="border-b pb-4 last:border-0 last:pb-0 space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="font-medium text-zinc-850">
                              Item #{idx + 1} — {item.produtoErpDescricao || `Código ERP: ${item.produtoErpCodigo}`}
                            </span>
                            <span className="text-zinc-500 font-semibold">{item.quantidade} un</span>
                          </div>
                          
                          <div className="grid grid-cols-1 gap-1">
                            <label className="text-xs text-zinc-500">Mapear para Produto local:</label>
                            <Select 
                              value={resItens[item.id] || ""} 
                              onValueChange={(val) => setResItens(prev => ({ ...prev, [item.id]: val }))}
                            >
                              <SelectTrigger className="w-full bg-white border border-zinc-200 text-xs py-1.5 h-auto">
                                <SelectValue placeholder="Pesquisar produto..." />
                              </SelectTrigger>
                              <SelectContent className="max-h-[200px] bg-white text-xs">
                                {products.map(p => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.descricao} {p.sku ? `(SKU: ${p.sku})` : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

              <div className="flex justify-end gap-2 pt-4 border-t shrink-0">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setSelectedPedido(null)}
                  disabled={isResolving}
                >
                  Cancelar
                </Button>
                <Button 
                  type="button" 
                  className="bg-orange-600 hover:bg-orange-700 text-white gap-2 font-medium"
                  style={{ backgroundColor: '#f97316' }}
                  onClick={handleSaveResolution}
                  disabled={isResolving}
                >
                  {isResolving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Salvando...
                    </>
                  ) : (
                    "Confirmar e Casar Dados"
                  )}
                </Button>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}

export default function NovoCarregamentoPage() {
  return (
    <Suspense fallback={
      <div className="flex h-[80vh] w-full flex-col items-center justify-center text-zinc-500 gap-3">
        <Loader2 className="animate-spin text-orange-500 size-8" />
        <span className="text-sm font-medium">Carregando roteirização inteligente dos pedidos...</span>
      </div>
    }>
      <NovoCarregamentoContent />
    </Suspense>
  );
}
