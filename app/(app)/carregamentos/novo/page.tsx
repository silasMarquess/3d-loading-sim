"use client";

import React, { useState, useEffect, useMemo } from "react";
import { RouteMap, ClientMapData } from "@/components/maps/RouteMap";
import { getClients } from "@/lib/actions/clients";
import { getProducts } from "@/lib/actions/products";
import { getVehicles } from "@/lib/actions/vehicles";
import { createCarregamento } from "@/lib/actions/carregamentos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash, ArrowLeft, ArrowRight, Save, Box, ChevronDown, ChevronUp, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { computePacking, PackingResult, PackingMode, PACKING_MODES } from "@/lib/packing/engine";
import { LoadingSequencePanel } from "@/components/visualization/LoadingSequencePanel";

// A Visualização 3D agora abre em uma aba separada (/visualizacao-3d) para evitar conflito de WebGL Context com o Google Maps

interface LoadingItem {
  produtoId: string;
  quantidade: number;
}

interface ClientItems {
  [clientId: string]: LoadingItem[];
}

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
        className="w-full overflow-hidden bg-card p-0"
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

            <div className="flex-1 overflow-y-auto p-1">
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
                          className="group relative overflow-hidden rounded-xl border bg-white p-4 transition-all hover:shadow-lg dark:bg-zinc-900 cursor-pointer flex flex-col justify-between"
                          onClick={() => handleAddItem(client.id, p.id, 1)}
                        >
                          <div>
                            <div className="flex items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                                <Box className="size-5" />
                              </div>
                              <div className="flex-1">
                                <h3
                                  className="font-semibold text-zinc-900 dark:text-zinc-50 line-clamp-2"
                                  title={p.descricao}
                                >
                                  {p.descricao}
                                </h3>
                                {p.sku && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                    Ref: {p.sku}
                                  </p>
                                )}
                                {p.pesoKg && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Peso: {p.pesoKg} kg
                                  </p>
                                )}
                                {p.comprimentoUtil && p.larguraUtil && p.alturaUtil && (
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Volume: {((Number(p.comprimentoUtil) * Number(p.larguraUtil) * Number(p.alturaUtil)) / 1000000).toFixed(3)} m³
                                  </p>
                                )}
                              </div>
                            </div>

                            {(p.comprimentoUtil || p.larguraUtil || p.alturaUtil) && (
                              <div className="mt-3 grid grid-cols-3 gap-1 text-center text-[10px] border-t pt-2">
                                <div>
                                  <div className="text-zinc-500 dark:text-zinc-400">
                                    Comp.
                                  </div>
                                  <div className="font-medium">
                                    {p.comprimentoUtil || "-"}cm
                                  </div>
                                </div>
                                <div>
                                  <div className="text-zinc-500 dark:text-zinc-400">
                                    Larg.
                                  </div>
                                  <div className="font-medium">
                                    {p.larguraUtil || "-"}cm
                                  </div>
                                </div>
                                <div>
                                  <div className="text-zinc-500 dark:text-zinc-400">
                                    Alt.
                                  </div>
                                  <div className="font-medium">
                                    {p.alturaUtil || "-"}cm
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between items-center mt-3 border-t pt-3">
                            <span
                              className={`text-sm font-semibold ${currentQty > 0 ? "text-orange-600" : "text-muted-foreground"}`}
                            >
                              Qtd: {currentQty}
                            </span>
                            <Button
                              size="sm"
                              variant={currentQty > 0 ? "default" : "secondary"}
                              className={
                                currentQty > 0
                                  ? "bg-orange-600 hover:bg-orange-700 text-white"
                                  : ""
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddItem(client.id, p.id, 1);
                              }}
                            >
                              {currentQty > 0 ? "+1" : "Adicionar"}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  {filteredProducts.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      Nenhum produto encontrado.
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  {items.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
                      Nenhum produto selecionado para este cliente. Adicione
                      produtos na aba "Todos os Produtos".
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {items.map((item: any, index: number) => {
                        const product = products.find(
                          (p: any) => p.id === item.produtoId,
                        );
                        return (
                          <div
                            key={index}
                            className="flex justify-between items-center p-4 border rounded-lg bg-background shadow-sm hover:border-orange-300 transition-colors"
                          >
                            <div className="pr-4">
                              <div className="font-medium">
                                {product?.descricao || "Produto Desconhecido"}
                              </div>
                              <div className="text-sm font-semibold text-orange-600 mt-1">
                                Qtd: {item.quantidade}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={() =>
                                  handleAddItem(client.id, item.produtoId, 1)
                                }
                                title="Adicionar mais 1"
                              >
                                <Plus className="size-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleRemoveItem(client.id, index)}
                                title="Remover item"
                              >
                                <Trash className="size-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pagination */}
            {activeTab === "all" && totalPages > 1 && (
              <div className="flex justify-between items-center border-t pt-2 shrink-0">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  Anterior
                </Button>
                <span className="text-sm text-muted-foreground">
                  Página {currentPage} de {totalPages}
                </span>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  Próxima
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default function NovoCarregamentoPage() {
  const router = useRouter();
  const [isRestored, setIsRestored] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [clients, setClients] = useState<ClientMapData[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<string>("");
  const [routeClients, setRouteClients] = useState<ClientMapData[]>([]);
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [openClients, setOpenClients] = useState<Record<string, boolean>>({});
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);

  // State for items per client — must be declared before packingResult
  const [clientItems, setClientItems] = useState<ClientItems>({});

  // ─── Packing (Manual Trigger) ──────────────────────────────────────────────
  const [packingResult, setPackingResult] = useState<PackingResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [packingMode, setPackingMode] = useState<PackingMode>("eficiente");

  useEffect(() => {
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
  }, []);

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
      selectedClientIds
    };
    sessionStorage.setItem("novoCarregamentoState", JSON.stringify(stateToSave));
  }, [step, selectedVehicle, routeClients, totalDistance, clientItems, packingResult, packingMode, openClients, selectedClientIds, isRestored]);

  const handleGenerateVisualization = () => {
    setIsCalculating(true);
    setTimeout(() => {
      const vehicle = vehicles.find((v) => v.id === selectedVehicle);
      if (!vehicle || routeClients.length === 0) {
        setPackingResult({ packed: [], unfit: [], occupancy: 0, totalVolumePacked: 0, vehicleVolume: 0, totalWeightPacked: 0, weightLimitExceeded: false });
      } else {
        const result = computePacking(vehicle, routeClients, clientItems, products, packingMode);
        setPackingResult(result);

        console.log("[Cubagem] Resultado:", {
          packedCount: result.packed.length,
          unfitCount: result.unfit.length,
          occupancy: result.occupancy.toFixed(1) + "%",
          sampleItem: result.packed[0] ? {
            pos: [result.packed[0].x, result.packed[0].y, result.packed[0].z],
            dim: [result.packed[0].w, result.packed[0].h, result.packed[0].d],
            zone: result.packed[0].zone,
          } : "nenhum",
          vehicleDims: [vehicle.larguraUtil, vehicle.alturaUtil, vehicle.comprimentoUtil],
        });

        // Salva dados no sessionStorage e abre a visualização 3D numa nova aba
        // Isso evita o conflito de WebGL Context com o Google Maps
        const viewerData = {
          vehicle: {
            larguraUtil: vehicle.larguraUtil,
            alturaUtil: vehicle.alturaUtil,
            comprimentoUtil: vehicle.comprimentoUtil,
          },
          packed: result.packed,
          unfit: result.unfit,
          occupancy: result.occupancy,
          products,        // Catálogo completo para resolver nomes/dims dos itens excedentes
          routeClients,    // Para resolver nomes de clientes sem item empacotado
        };
        sessionStorage.setItem("truckViewer3DData", JSON.stringify(viewerData));
        window.open("/visualizacao-3d", "_blank");
      }
      setIsCalculating(false);
    }, 50);
  };

  const toggleClient = (clientId: string) => {
    setOpenClients(prev => ({ ...prev, [clientId]: !prev[clientId] }));
  };

  // Auto-expand when navigating to Step 2
  React.useEffect(() => {
    if (step === 2) {
      const expanded: Record<string, boolean> = {};
      routeClients.forEach(c => { expanded[c.id] = true; });
      setOpenClients(expanded);
      // Reseta a visualização ao voltar pro passo 2 para forçar o recálculo
      setPackingResult(null);
    }
  }, [step]);

  useEffect(() => {
    const load = async () => {
      const data = await getClients();
      setClients(
        data
          .filter((c) => c.lat && c.lng)
          .map((c) => ({
            id: c.id,
            nome: c.nome,
            lat: c.lat!,
            lng: c.lng!,
          })),
      );

      const prods = await getProducts();
      setProducts(prods);

      const vecs = await getVehicles();
      setVehicles(vecs);
    };
    load();
  }, []);

  const handleRouteCalculated = React.useCallback((
    orderedClients: ClientMapData[],
    distance: number,
  ) => {
    setRouteClients(orderedClients);
    setTotalDistance(distance);
  }, []);

  const handleAddItem = (
    clientId: string,
    produtoId: string,
    quantidade: number,
  ) => {
    if (!produtoId || quantidade <= 0) return;

    setClientItems((prev) => {
      const items = prev[clientId] || [];
      // Check if product already exists for this client
      const existingItemIndex = items.findIndex(
        (i) => i.produtoId === produtoId,
      );

      if (existingItemIndex >= 0) {
        const newItems = [...items];
        newItems[existingItemIndex].quantidade += quantidade;
        return { ...prev, [clientId]: newItems };
      }

      return { ...prev, [clientId]: [...items, { produtoId, quantidade }] };
    });
  };

  const handleRemoveItem = (clientId: string, index: number) => {
    setClientItems((prev) => {
      const items = [...(prev[clientId] || [])];
      items.splice(index, 1);
      return { ...prev, [clientId]: items };
    });
  };

  const handleSave = async () => {
    if (!selectedVehicle) {
      alert("Por favor, selecione um veículo primeiro.");
      return;
    }

    setIsSaving(true);

    // Prepare items array
    const items: any[] = [];
    routeClients.forEach((client, index) => {
      const cItems = clientItems[client.id] || [];
      cItems.forEach((item) => {
        items.push({
          produtoId: item.produtoId,
          clienteId: client.id,
          quantidade: item.quantidade,
          ordemDescarga: index + 1, // Stop ID
        });
      });
    });

    if (items.length === 0) {
      alert("Adicione pelo menos um item ao carregamento.");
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
      router.push("/carregamentos"); // Assume this list route exists
    } else {
      alert(("error" in res ? res.error : undefined) || "Erro ao salvar carregamento.");
    }

    setIsSaving(false);
  };

  const handleCancel = () => {
    if (confirm("Tem certeza que deseja cancelar? Todos os dados não salvos serão perdidos.")) {
      sessionStorage.removeItem("novoCarregamentoState");
      sessionStorage.removeItem("truckViewer3DData");
      setStep(1);
      setSelectedClientIds([]);
      setRouteClients([]);
      setClientItems({});
      setTotalDistance(0);
      setPackingResult(null);
      setSelectedVehicle("");
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Novo Carregamento</h1>
        <p className="text-muted-foreground">
          {step === 1
            ? "Passo 1: Crie uma rota selecionando os clientes no mapa."
            : "Passo 2: Associe os produtos que serão entregues a cada cliente na rota."}
        </p>
      </div>

      {step === 1 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* COLUNA ESQUERDA: Mapa (passo 1) */}
          <div className="space-y-4 lg:col-span-2">
            <h2 className="text-xl font-semibold">1. Definir Rota</h2>
            <RouteMap
              clients={clients}
              onRouteCalculated={handleRouteCalculated}
              readOnly={false}
              selectedClientIds={selectedClientIds}
              onSelectedClientIdsChange={setSelectedClientIds}
            />
          </div>

          {/* COLUNA DIREITA: Formulário (passo 1) */}
          <div className="space-y-6">
            <div className="p-4 border rounded-lg bg-card">
              <label className="text-sm font-semibold mb-2 block">
                Selecione o Veículo
              </label>
              <select
                className="w-full p-2 border rounded-md bg-background"
                value={selectedVehicle}
                onChange={(e) => setSelectedVehicle(e.target.value)}
              >
                <option value="">-- Selecione --</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.descricao} ({Number(v.capacidadeKg)}kg)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h2 className="text-xl font-semibold mb-4">Resumo da Rota</h2>
              {routeClients.length === 0 ? (
                <div className="p-4 border border-dashed rounded-lg text-center text-muted-foreground">
                  Nenhuma rota definida. Clique nos clientes no mapa para
                  adicioná-los.
                </div>
              ) : (
                <div className="space-y-4 border rounded-lg p-4 bg-card">
                  <div className="text-sm">
                    <span className="font-semibold">
                      Distância Total Estimada:{" "}
                    </span>
                    {totalDistance > 0
                      ? (totalDistance / 1000).toFixed(2) + " km"
                      : "Calculando..."}
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm">
                      Ordem de Visitação:
                    </h3>
                    <ul className="space-y-8 max-h-[450px] overflow-y-auto pl-4 relative">
                      {routeClients.map((client, index) => (
                        <li
                          key={client.id}
                          className="text-sm flex items-start gap-4 relative min-h-[40px]"
                        >
                          {index < routeClients.length - 1 && (
                            <div className="absolute left-3 top-4 w-0.5 h-full bg-orange-200 dark:bg-orange-900/30"></div>
                          )}
                          <span className="relative z-10 flex-shrink-0 w-6 h-6 rounded-full bg-orange-600 text-white text-xs flex items-center justify-center font-bold mt-0.5">
                            {index + 1}
                          </span>
                          <div className="flex flex-col gap-1 pt-0.5">
                            <div className="font-medium text-zinc-800 dark:text-zinc-200">
                              {client.nome}
                            </div>
                            <div className="text-xs text-zinc-500">
                              Parada {index + 1}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <Button
                className="w-full bg-orange-600 hover:bg-orange-700 text-white"
                size="lg"
                disabled={routeClients.length === 0 || !selectedVehicle}
                onClick={() => setStep(2)}
              >
                Avançar: Adicionar Itens <ArrowRight className="ml-2 size-4" />
              </Button>
              <Button
                className="w-full text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                variant="outline"
                size="lg"
                onClick={handleCancel}
              >
                Cancelar Carregamento
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-2xl font-semibold">2. Associar Produtos e Visualizar Cubagem</h2>
            <Button variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="mr-2 size-4" /> Voltar ao Mapa
            </Button>
          </div>
          
          {/* TOP ROW: Produtos e Roteiro */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Esquerda: Associar Produtos (Accordions) */}
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
              <h3 className="text-lg font-medium text-muted-foreground mb-4">Adicionar Itens por Cliente</h3>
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
                    id={`client-${client.id}`}
                    className="border rounded-xl bg-white dark:bg-zinc-900 shadow-sm relative overflow-hidden transition-all"
                  >
                    <div className="absolute top-0 left-0 w-1.5 h-full bg-orange-500"></div>

                    {/* Accordion Header */}
                    <button
                      className="w-full flex items-center justify-between px-6 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left"
                      onClick={() => toggleClient(client.id)}
                    >
                      <div className="flex items-center gap-3">
                        <span className="bg-orange-100 text-orange-800 text-xs px-2 py-0.5 rounded-full font-bold shrink-0">
                          Parada {index + 1}
                        </span>
                        <h3 className="font-bold text-base">{client.nome}</h3>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {items.length > 0 && (
                          <div className="flex items-center gap-2 text-xs text-zinc-500">
                            <span className="flex items-center gap-1">
                              <Package className="size-3" />
                              {totalQty} itens
                            </span>
                            <span className="text-zinc-300">|</span>
                            <span>{totalVolume.toFixed(3)} m³</span>
                          </div>
                        )}
                        {items.length === 0 && (
                          <span className="text-xs text-zinc-400 italic">Sem produtos</span>
                        )}
                        {isOpen ? <ChevronUp className="size-4 text-zinc-400" /> : <ChevronDown className="size-4 text-zinc-400" />}
                      </div>
                    </button>

                    {/* Accordion Body */}
                    {isOpen && (
                      <div className="px-6 pb-4 space-y-3 border-t">
                        {items.length > 0 && (
                          <ul className="space-y-1.5 mt-3">
                            {items.map((item, i) => {
                              const product = products.find((p) => p.id === item.produtoId);
                              const vol = product?.comprimentoUtil && product?.larguraUtil && product?.alturaUtil
                                ? ((Number(product.comprimentoUtil) * Number(product.larguraUtil) * Number(product.alturaUtil)) / 1000000) * item.quantidade
                                : null;
                              return (
                                <li
                                  key={i}
                                  className="flex justify-between items-center text-sm bg-zinc-50 dark:bg-zinc-800/50 px-3 py-2 rounded-lg"
                                >
                                  <div>
                                    <span className="font-medium">{product?.descricao || "Produto Desconhecido"}</span>
                                    {vol !== null && (
                                      <span className="text-xs text-zinc-500 ml-2">
                                        {vol.toFixed(3)} m³
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="text-sm font-semibold text-orange-600">Qtd: {item.quantidade}</span>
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

                        <div className="flex justify-end pt-2">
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

            {/* Direita: Ordem de Carregamento */}
            <div style={{ height: "600px" }}>
              {!packingResult ? (
                <div className="flex flex-col items-center justify-center h-full border rounded-lg bg-zinc-50 dark:bg-zinc-800/50 p-6 text-center space-y-4">
                  <Package className="size-12 text-zinc-400" />
                  <div>
                    <h3 className="font-semibold text-lg">Cubagem Pendente</h3>
                    <p className="text-sm text-zinc-500 mb-4">Adicione os produtos aos clientes na lista ao lado e clique abaixo para calcular a ordem de carregamento e a visualização 3D.</p>
                  </div>
                   {/* Seletor de Modo de Empacotamento */}
                  <div className="space-y-2 w-full">
                    <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Modo de Carregamento</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.entries(PACKING_MODES) as [PackingMode, typeof PACKING_MODES[PackingMode]][]).map(([key, mode]) => (
                        <button
                          key={key}
                          onClick={() => setPackingMode(key)}
                          className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border-2 text-center transition-all cursor-pointer ${
                            packingMode === key
                              ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20"
                              : "border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600"
                          }`}
                        >
                          <span className="text-lg">{mode.icon}</span>
                          <span className={`text-xs font-semibold ${packingMode === key ? "text-orange-600" : "text-zinc-700 dark:text-zinc-300"}`}>
                            {mode.label}
                          </span>
                          <span className="text-[10px] text-zinc-500 leading-tight">{mode.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button 
                    size="lg" 
                    className="w-full bg-orange-600 hover:bg-orange-700 text-white"
                    onClick={handleGenerateVisualization}
                    disabled={isCalculating}
                  >
                    {isCalculating ? "Calculando..." : "Gerar Visualização e Roteiro"}
                  </Button>
                </div>
              ) : (
                <div className="h-full flex flex-col gap-3">
                  <div className="flex justify-between items-center bg-zinc-50 dark:bg-zinc-800/60 p-3 rounded-lg border shrink-0">
                     <span className="text-sm font-medium">Cubagem Calculada</span>
                     <Button variant="outline" size="sm" onClick={handleGenerateVisualization} disabled={isCalculating}>
                        {isCalculating ? "Recalculando..." : "Atualizar Cubagem"}
                     </Button>
                  </div>
                  <div className="flex-1 min-h-0">
                    <LoadingSequencePanel
                      packed={packingResult.packed}
                      unfit={packingResult.unfit}
                      vehicleCapacityKg={Number(vehicles.find((v) => v.id === selectedVehicle)?.capacidadeKg) || undefined}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM ROW: Link para Visualização 3D */}
          {packingResult && (
            <div className="w-full rounded-xl border shadow-sm bg-zinc-50 dark:bg-zinc-800/50 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-2xl">
                    📦
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">Visualização 3D Gerada</h3>
                    <p className="text-sm text-muted-foreground">
                      {packingResult.packed.length} itens posicionados | Ocupação: {packingResult.occupancy.toFixed(1)}%
                      {packingResult.unfit.length > 0 && (
                        <span className="text-red-500 ml-2">
                          | ⚠ {packingResult.unfit.length} item(s) não couberam
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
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
                  Reabrir Visualização 3D ↗
                </Button>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-6 border-t">
            <Button
              size="lg"
              variant="outline"
              className="text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
              onClick={handleCancel}
              disabled={isSaving}
            >
              Cancelar Carregamento
            </Button>
            <Button
              size="lg"
              className="bg-orange-600 hover:bg-orange-700 text-white"
              onClick={handleSave}
              disabled={isSaving}
            >
              <Save className="mr-2 size-4" />{" "}
              {isSaving ? "Salvando..." : "Finalizar Carregamento"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
