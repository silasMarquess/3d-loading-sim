"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { RouteMap, ClientMapData } from "@/components/maps/RouteMap";
import { getClients } from "@/lib/actions/clients";
import { getProducts, saveProduct } from "@/lib/actions/products";
import { getVehicles } from "@/lib/actions/vehicles";
import { createCarregamento, updateCarregamento, getCarregamentoById, getCarregamentoPedidos } from "@/lib/actions/carregamentos";
import { getPedidos, resolverErroPedido } from "@/lib/actions/pedidos";
import { getEmpresaPerfil } from "@/lib/actions/empresa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash, ArrowLeft, ArrowRight, Save, Box, ChevronDown, ChevronUp, Package, Loader2, CheckCircle2, AlertTriangle, Route as RouteIcon, User, HelpCircle, AlertCircle, Eye, PanelLeftClose, PanelLeftOpen, BrainCircuit, Map as MapIcon } from "lucide-react";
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
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { computePacking, PackingResult } from "@/lib/packing/engine";
import { LoadingSequencePanel } from "@/components/visualization/LoadingSequencePanel";
import { agruparPedidosPorRegiao, salvarGruposIA, RouteGroup } from "@/lib/actions/routing-ia";

function SearchableSelect({
  items,
  value,
  onChange,
  placeholder,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = React.useMemo(() => {
    if (!search) return items.slice(0, 10);
    return items
      .filter((i) => i.label.toLowerCase().includes(search.toLowerCase()))
      .slice(0, 10);
  }, [items, search]);

  const selectedItem = items.find((i) => i.id === value);

  return (
    <div className="relative w-full" ref={ref}>
      <div
        className="flex h-9 w-full items-center justify-between rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-sm shadow-sm cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <span className={selectedItem ? "text-zinc-900 truncate" : "text-zinc-500"}>
          {selectedItem?.label || placeholder}
        </span>
        <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
      </div>
      {open && (
        <div className="absolute top-full mt-1 w-full z-50 rounded-md border border-zinc-200 bg-white shadow-md overflow-hidden flex flex-col">
          <div className="p-2 border-b">
            <input
              autoFocus
              className="w-full text-sm outline-none px-2 py-1 rounded bg-zinc-50 border border-zinc-200"
              placeholder="Pesquisar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-2 text-sm text-zinc-500 text-center">Nenhum resultado.</div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-zinc-100 truncate ${
                    value === item.id ? "bg-orange-50 text-orange-900 font-medium" : "text-zinc-700"
                  }`}
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  title={item.label}
                >
                  {item.label}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function QuickAddProductDialog({
  item,
  onCreated,
}: {
  item: any;
  onCreated: (newProduct: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    descricao: item.produtoErpDescricao || `Produto ${item.produtoErpCodigo}`,
    sku: item.produtoErpCodigo || "",
    comprimentoUtil: "",
    larguraUtil: "",
    alturaUtil: "",
    pesoKg: "1",
  });

  const handleSave = async () => {
    if (!formData.descricao || !formData.comprimentoUtil || !formData.larguraUtil || !formData.alturaUtil) {
      alert("Preencha descrição e as dimensões!");
      return;
    }
    setIsSaving(true);
    try {
      const result = await saveProduct({
        descricao: formData.descricao,
        sku: formData.sku,
        comprimentoUtil: Number(formData.comprimentoUtil),
        larguraUtil: Number(formData.larguraUtil),
        alturaUtil: Number(formData.alturaUtil),
        pesoKg: Number(formData.pesoKg),
      });
      if (result) {
        onCreated(result);
        setOpen(false);
      } else {
        alert("Erro ao cadastrar. Tente novamente.");
      }
    } catch (e) {
      alert("Erro ao salvar produto");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50 mt-1" />}>
        <Plus className="size-3 mr-1" />
        Cadastrar Rápido
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cadastro Rápido de Produto</DialogTitle>
          <DialogDescription>
            Adicione as dimensões para poder usar este item na simulação 3D.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-500">Descrição</label>
            <Input value={formData.descricao} onChange={(e) => setFormData({...formData, descricao: e.target.value})} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-zinc-500">SKU (Código ERP)</label>
            <Input value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-500">Comp. (cm)</label>
              <Input type="number" step="any" value={formData.comprimentoUtil} onChange={(e) => setFormData({...formData, comprimentoUtil: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-500">Larg. (cm)</label>
              <Input type="number" step="any" value={formData.larguraUtil} onChange={(e) => setFormData({...formData, larguraUtil: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-zinc-500">Alt. (cm)</label>
              <Input type="number" step="any" value={formData.alturaUtil} onChange={(e) => setFormData({...formData, alturaUtil: e.target.value})} />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button disabled={isSaving} onClick={handleSave} className="bg-orange-600 hover:bg-orange-700 text-white">
            {isSaving ? "Salvando..." : "Salvar e Selecionar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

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
    id: string | null;
    nome: string | null;
    lat: string | null;
    lng: string | null;
    cidade?: string | null;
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

const getHaversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (x: number) => x * Math.PI / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export function CarregamentoEditor({ initialCarregamentoId }: { initialCarregamentoId?: string }) {
  const router = useRouter();
  const [isRestored, setIsRestored] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  // Dados Básicos do Catálogo
  const [clients, setClients] = useState<ClientMapData[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [empresaPerfil, setEmpresaPerfil] = useState<ClientMapData | null>(null);

  // Dados da Mesa de Operações (Pedidos Pendentes)
  const [ordersList, setOrdersList] = useState<PedidoInfo[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [erpIdFilter, setErpIdFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | "prontos" | "incompletos">("todos");
  const [sortOption, setSortOption] = useState<"erpId" | "dataDesc" | "dataAsc" | "clienteAsc" | "clienteDesc">("erpId");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Roteirização e Cubagem
  const [selectedVehicle, setSelectedVehicle] = useState<string>("");
  const [routeClients, setRouteClients] = useState<ClientMapData[]>([]);
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);
  const [openClients, setOpenClients] = useState<Record<string, boolean>>({});
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [clientItems, setClientItems] = useState<ClientItems>({});

  const [packingResult, setPackingResult] = useState<PackingResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [packingProgress, setPackingProgress] = useState(0);

  // Mapeamento De-Para Modal
  const [selectedPedido, setSelectedPedido] = useState<PedidoInfo | null>(null);
  const [resClienteId, setResClienteId] = useState<string>("");
  const [resItens, setResItens] = useState<Record<string, string>>({});
  const [isResolving, setIsResolving] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [reprocessMsg, setReprocessMsg] = useState<string | null>(null);

  // IA Routing State
  const [iaModalOpen, setIaModalOpen] = useState(false);
  const [iaNumRoutes, setIaNumRoutes] = useState(2);
  const [iaGroups, setIaGroups] = useState<RouteGroup[] | null>(null);
  const [iaLoading, setIaLoading] = useState(false);
  const [iaVehicleSelections, setIaVehicleSelections] = useState<Record<string, string>>({});
  const [iaDepot, setIaDepot] = useState<any>(null);
  const [previewGroup, setPreviewGroup] = useState<RouteGroup | null>(null);

  // ─── CARGA INICIAL DOS DADOS ──────────────────────────────────────────────

  const handleGerarGruposIA = async () => {
    if (!selectedVehicle) {
      alert("Selecione um veículo primeiro.");
      return;
    }
    setIaLoading(true);
    const res = await agruparPedidosPorRegiao(selectedVehicle);
    if (res.success && res.data) {
      setIaGroups(res.data);
      setIaDepot(res.depot);
      
      // Auto-select the chosen vehicle for all groups
      const newSelections: Record<string, string> = {};
      res.data.forEach(g => {
         newSelections[g.id] = selectedVehicle;
      });
      setIaVehicleSelections(newSelections);

    } else {
      alert("Erro: " + res.error);
    }
    setIaLoading(false);
  };

  const handleSalvarGruposIA = async () => {
    if (!iaGroups) return;
    
    const gruposParaSalvar = [];
    for (const g of iaGroups) {
      const vId = iaVehicleSelections[g.id];
      if (!vId) {
        alert("Selecione um veículo para todas as rotas (ou feche rotas vazias).");
        return;
      }
      gruposParaSalvar.push({
        veiculoId: vId,
        route: g,
        depot: iaDepot
      });
    }

    setIaLoading(true);
    const res = await salvarGruposIA(gruposParaSalvar);
    if (res.success && 'count' in res) {
      alert(`${res.count} carregamentos gerados com sucesso!`);
      setIaModalOpen(false);
      router.push("/carregamentos");
    } else {
      alert("Erro ao salvar: " + (res as any).error);
    }
    setIaLoading(false);
  };

  useEffect(() => {
    let mounted = true;

    async function load() {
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

      const peds = await getPedidos(initialCarregamentoId);
      setOrdersList(peds);

      const empresa = await getEmpresaPerfil();
      if (empresa && empresa.lat && empresa.lng) {
        setEmpresaPerfil({
          id: "depot",
          nome: "Depósito",
          lat: Number(empresa.lat),
          lng: Number(empresa.lng),
        });
      }

      if (initialCarregamentoId) {
        // MODO EDIÇÃO: Carrega os dados do banco e sobrescreve sessionStorage
        const existing = await getCarregamentoById(initialCarregamentoId);
        if (existing && mounted) {
          const pedIds = await getCarregamentoPedidos(initialCarregamentoId);
          setSelectedIds(new Set(pedIds));
          setSelectedVehicle(existing.veiculo?.id || "");
          
          if ((existing.rotaJson as any)?.stops) {
            setRouteClients((existing.rotaJson as any).stops.map((s: any) => ({ ...s, lat: 0, lng: 0 }))); // lat/lng serão preenchidos pelo merge, mas não são estritamente necessários aqui no step 1
            setSelectedClientIds((existing.rotaJson as any).stops.map((s: any) => s.id));
          }
          if ((existing.rotaJson as any)?.distance) setTotalDistance((existing.rotaJson as any).distance);

          // Reconstrói clientItems do banco (útil caso o usuário já vá para o step 2)
          const itemsMap: Record<string, LoadingItem[]> = {};
          existing.items.forEach((item: any) => {
            const cId = item.cliente.id;
            if (!itemsMap[cId as string]) itemsMap[cId as string] = [];
            itemsMap[cId as string].push({ produtoId: item.produto.id, quantidade: item.quantidade });
          });
          setClientItems(itemsMap);
          setStep(1); // Força iniciar no step 1 para ver a mesa de operações
        }
      } else {
        // Restaura do sessionStorage se existir (apenas para criação nova)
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
            if (parsed.openClients) setOpenClients(parsed.openClients);
            if (parsed.selectedClientIds) setSelectedClientIds(parsed.selectedClientIds);
            if (parsed.selectedIdsArray) setSelectedIds(new Set(parsed.selectedIdsArray));
          } catch (e) {
            console.error("Error loading state", e);
          }
        }
      }
      if (mounted) setIsRestored(true);
    };

    // Só roda o load se ainda não estiver restored OU se tiver initialCarregamentoId
    if (!isRestored || initialCarregamentoId) {
      load();
    }

    return () => { mounted = false; };
  }, [initialCarregamentoId]);

  // Salva no sessionStorage em tempo real (apenas se for novo carregamento)
  useEffect(() => {
    if (!isRestored || initialCarregamentoId) return;
    const stateToSave = {
      step,
      selectedVehicle,
      routeClients,
      totalDistance,
      clientItems,
      packingResult,
      openClients,
      selectedClientIds,
      selectedIdsArray: Array.from(selectedIds),
    };
    sessionStorage.setItem("novoCarregamentoState", JSON.stringify(stateToSave));
  }, [step, selectedVehicle, routeClients, totalDistance, clientItems, packingResult, openClients, selectedClientIds, selectedIds, isRestored]);

  // ─── MEMOS DE ROTAS E CLIENTES ──────────────────────────────────────────

  // Filtro e Busca de Pedidos para a Mesa de Operações (comporta centenas de pedidos)
  const filteredOrders = useMemo(() => {
    return ordersList.filter(pedido => {
      const matchesSearch =
        (pedido.cliente?.nome || pedido.clienteNome || "Cliente Desconhecido").toLowerCase().includes(searchQuery.toLowerCase());

      const matchesErpId = erpIdFilter.trim() === "" ||
        String(pedido.erpId || "").toLowerCase().includes(erpIdFilter.trim().toLowerCase());

      if (statusFilter === "prontos") {
        return matchesSearch && matchesErpId && pedido.status === "pronto";
      }
      if (statusFilter === "incompletos") {
        return matchesSearch && matchesErpId && pedido.status !== "pronto";
      }
      return matchesSearch && matchesErpId;
    });
  }, [ordersList, searchQuery, erpIdFilter, statusFilter]);

  // Ordena os pedidos filtrados para que os selecionados fiquem sempre no topo, garantindo que não sumam da tela ao paginar/limitar
  const sortedFilteredOrders = useMemo(() => {
    const sorted = [...filteredOrders].sort((a, b) => {
      if (sortOption === "dataDesc") {
        const da = a.dataEmissao ? new Date(a.dataEmissao).getTime() : 0;
        const db = b.dataEmissao ? new Date(b.dataEmissao).getTime() : 0;
        if (db !== da) return db - da;
      } else if (sortOption === "dataAsc") {
        const da = a.dataEmissao ? new Date(a.dataEmissao).getTime() : 0;
        const db = b.dataEmissao ? new Date(b.dataEmissao).getTime() : 0;
        if (da !== db) return da - db;
      } else if (sortOption === "clienteAsc") {
        const ca = a.cliente?.nome || a.clienteNome || "";
        const cb = b.cliente?.nome || b.clienteNome || "";
        const cmp = ca.localeCompare(cb);
        if (cmp !== 0) return cmp;
      } else if (sortOption === "clienteDesc") {
        const ca = a.cliente?.nome || a.clienteNome || "";
        const cb = b.cliente?.nome || b.clienteNome || "";
        const cmp = cb.localeCompare(ca);
        if (cmp !== 0) return cmp;
      }
      const ea = a.erpId || "";
      const eb = b.erpId || "";
      return ea.localeCompare(eb, undefined, { numeric: true });
    });
    return sorted.sort((a, b) => {
      const aSel = selectedIds.has(a.id) ? 1 : 0;
      const bSel = selectedIds.has(b.id) ? 1 : 0;
      return bSel - aSel;
    });
  }, [filteredOrders, selectedIds, sortOption]);

  const PAGE_SIZE = 20;
  const [currentPage, setCurrentPage] = React.useState(1);

  // Reset page when filter changes
  React.useEffect(() => { setCurrentPage(1); }, [searchQuery, erpIdFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(sortedFilteredOrders.length / PAGE_SIZE));

  // Paginated orders - selected always go first (already sorted)
  const visibleOrders = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return sortedFilteredOrders.slice(start, start + PAGE_SIZE);
  }, [sortedFilteredOrders, currentPage]);

  const counts = useMemo(() => {
    const total = ordersList.length;
    const prontos = ordersList.filter(p => p.status === "pronto").length;
    const incompletos = total - prontos;
    return { total, prontos, incompletos };
  }, [ordersList]);

  // Todos os clientes válidos para plotar no mapa
  const allMapClients = useMemo(() => {
    const unique = new Map<string, ClientMapData>();
    
    if (empresaPerfil) {
      unique.set(empresaPerfil.id, empresaPerfil);
    }

    ordersList.forEach(p => {
      if (p.cliente?.id && p.cliente?.lat && p.cliente?.lng) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome || "",
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });
    return Array.from(unique.values());
  }, [ordersList, empresaPerfil]);

  // Pedidos prontos selecionados (mantendo a ordem de inserção)
  const selectedReadyOrders = useMemo(() => {
    return Array.from(selectedIds)
      .map(id => ordersList.find(p => p.id === id && (p.status === "pronto" || p.status === "em_rota")))
      .filter((p): p is PedidoInfo => p !== undefined);
  }, [ordersList, selectedIds]);

  // Clientes da rota selecionada (obedecendo a ordem manual)
  const selectedClients = useMemo(() => {
    const unique = new Map<string, ClientMapData>();
    selectedReadyOrders.forEach(p => {
      if (p.cliente?.id && p.cliente?.lat && p.cliente?.lng && !unique.has(p.cliente.id)) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome || "",
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });
    
    const list = Array.from(unique.values());

    const ordered: ClientMapData[] = [];
    if (empresaPerfil) {
      ordered.push(empresaPerfil);
    }
    ordered.push(...list);

    return ordered;
  }, [selectedReadyOrders, empresaPerfil]);

  // Sincroniza os IDs dos clientes selecionados para o mapa
  const activeRouteClientIds = useMemo(() => {
    return selectedClients.map(c => c.id);
  }, [selectedClients]);

  // Cálculo de Distância de Retorno e Estimativa de Combustível
  const distanceInfo = useMemo(() => {
    if (selectedClients.length < 2 || totalDistance === 0) return { returnDist: 0, totalWithReturn: totalDistance, fuelEst: null, veiculoConsumo: null };
    const first = selectedClients[0];
    const last = selectedClients[selectedClients.length - 1];
    const returnDist = getHaversineDistance(first.lat, first.lng, last.lat, last.lng);
    const totalWithReturn = totalDistance + returnDist;
    let fuelEst = null;
    const v = vehicles.find(x => x.id === selectedVehicle);
    if (v && v.consumoMedio) {
      const consumo = Number(v.consumoMedio);
      if (consumo > 0) fuelEst = (totalWithReturn / 1000) / consumo;
    }
    return { returnDist, totalWithReturn, fuelEst, veiculoConsumo: v?.consumoMedio };
  }, [totalDistance, selectedClients, selectedVehicle, vehicles]);

  // Pre-cálculo de Cubagem 3D em tempo real
  const prePackingResult = useMemo(() => {
    const vehicle = vehicles.find((v) => v.id === selectedVehicle);
    if (!vehicle || selectedReadyOrders.length === 0) return null;

    // 1. Clientes otimizados pela rota (TSP)
    const tspClients = selectedClients;

    // 2. Agrupamento dos itens dos pedidos selecionados
    const tempClientItems: Record<string, LoadingItem[]> = {};
    selectedReadyOrders.forEach(order => {
      if (order.cliente) {
        const cId = order.cliente.id;
        if (!tempClientItems[cId as string]) tempClientItems[cId as string] = [];

        order.itens.forEach(item => {
          if (item.produtoId) {
            const existing = tempClientItems[cId as string].find(i => i.produtoId === item.produtoId);
            if (existing) {
              existing.quantidade += item.quantidade;
            } else {
              tempClientItems[cId as string].push({ produtoId: item.produtoId, quantidade: item.quantidade });
            }
          }
        });
      }
    });

    try {
      const result = computePacking(vehicle, tspClients, tempClientItems as any, products);
      
      const totalVolumeAll = result.totalVolumePacked + result.unfit.reduce((acc, item: any) => {
        const produtoId = typeof item === "string" ? item.split("__")[0] : item.produtoId;
        const prod = products.find(p => p.id === produtoId);
        if (prod) {
          const comp = Number(prod.comprimentoUtil || prod.comprimento || 0);
          const larg = Number(prod.larguraUtil || prod.largura || 0);
          const alt = Number(prod.alturaUtil || prod.altura || 0);
          const qtd = typeof item === "string" ? 1 : (item.quantidade || 1);
          return acc + (comp * larg * alt * qtd);
        }
        return acc;
      }, 0);

      const totalWeightAll = result.totalWeightPacked + result.unfit.reduce((acc, item: any) => {
        const produtoId = typeof item === "string" ? item.split("__")[0] : item.produtoId;
        const prod = products.find(p => p.id === produtoId);
        if (prod) {
          const peso = Number(prod.pesoKg || prod.peso || 0);
          const qtd = typeof item === "string" ? 1 : (item.quantidade || 1);
          return acc + (peso * qtd);
        }
        return acc;
      }, 0);

      const unfitCountCalc = result.unfit.reduce((acc, item: any) => {
        return acc + (typeof item === "string" ? 1 : (item.quantidade || 1));
      }, 0);

      return {
        ...result,
        totalVolumeAll,
        totalWeightAll,
        isFullyPacked: result.unfit.length === 0,
        unfitCount: unfitCountCalc,
        weightCapacity: Number(vehicle.capacidadeKg) || 0,
      };
    } catch (e) {
      console.error("Real-time pre-packing computation failed", e);
      return null;
    }
  }, [selectedVehicle, selectedReadyOrders, selectedClients, products, vehicles]);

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
    // Iterate over newIds first to preserve the manual map click order
    newIds.forEach(cId => {
      ordersList.forEach(p => {
        if ((p.status === "pronto" || p.status === "em_rota") && p.cliente?.id === cId) {
          next.add(p.id);
        }
      });
    });
    setSelectedIds(next);
  }, [ordersList]);

  // Transição Inline para o Passo 2
  const handleProceedToStep2 = () => {
    if (selectedIds.size === 0 || !selectedVehicle) return;

    // 1. Mapeia a rota de clientes preservando a ordem atual se existir
    const newRouteClients: ClientMapData[] = [];
    let orderCounter = 1;

    // Primeiro, mantemos os clientes que já estavam na rota e ainda estão selecionados
    routeClients.forEach(existingClient => {
      const isStillSelected = selectedClients.some(sc => sc.id === existingClient.id);
      if (isStillSelected) {
        newRouteClients.push({ ...existingClient, ordemVisita: orderCounter++ });
      }
    });

    // Depois, adicionamos os clientes novos que foram selecionados
    selectedClients.forEach(sc => {
      const isAlreadyInRoute = newRouteClients.some(nrc => nrc.id === sc.id);
      if (!isAlreadyInRoute) {
        newRouteClients.push({
          id: sc.id,
          nome: sc.nome,
          lat: sc.lat,
          lng: sc.lng,
          ordemVisita: orderCounter++,
        });
      }
    });

    setRouteClients(newRouteClients);
    setSelectedClientIds(newRouteClients.map(c => c.id));

    // 2. Agrupa os itens
    const itemsMap: Record<string, LoadingItem[]> = {};
    selectedReadyOrders.forEach(order => {
      if (order.cliente) {
        const cId = order.cliente.id;
        if (!itemsMap[cId as string]) itemsMap[cId as string] = [];

        order.itens.forEach(item => {
          if (item.produtoId) {
            const existing = itemsMap[cId as string].find((i: any) => i.produtoId === item.produtoId);
            if (existing) {
              existing.quantidade += item.quantidade;
            } else {
              itemsMap[cId as string].push({ produtoId: item.produtoId, quantidade: item.quantidade });
            }
          }
        });
      }
    });
    setClientItems(itemsMap as any);

    // 3. Abre os accordions
    const expanded: Record<string, boolean> = {};
    newRouteClients.forEach(c => { expanded[c.id] = true; });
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
    setPackingProgress(0);

    const vehicle = vehicles.find((v) => v.id === selectedVehicle);
    if (!vehicle || routeClients.length === 0) {
      setPackingResult({ packed: [], unfit: [], occupancy: 0, totalVolumePacked: 0, vehicleVolume: 0, totalWeightPacked: 0, weightLimitExceeded: false });
      setIsCalculating(false);
      return;
    }

    try {
      const worker = new Worker(new URL('@/worker/packing.worker.ts', import.meta.url), { type: 'module' });

      worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg.type === "progress") {
          setPackingProgress(msg.percent);
        } else if (msg.type === "done") {
          const result = msg.result;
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
          
          setIsCalculating(false);
          worker.terminate();
        }
      };

      worker.onerror = (err) => {
        console.error("Worker error:", err);
        setIsCalculating(false);
        worker.terminate();
      };

      worker.postMessage({
        vehicle,
        routeClients,
        clientItems,
        products,
        iterations: 100
      });
    } catch (err) {
      console.error("Error starting Web Worker", err);
      setIsCalculating(false);
    }
  };

  const getPackedAndUnfitItems = () => {
    const unfitCounts: Record<string, Record<string, number>> = {};
    if (packingResult && packingResult.unfit && packingResult.unfit.length > 0) {
      const unfitInstances = new Set<string>();
      packingResult.unfit.forEach((boxName: string) => {
        const parts = boxName.split("__");
        const produtoId = parts[0];
        const clientId = parts[1];
        const stopId = parts[2];
        const q = parts[3];
        unfitInstances.add(`${produtoId}__${clientId}__${stopId}__${q}`);
      });

      unfitInstances.forEach(inst => {
        const [produtoId, clientId] = inst.split("__");
        if (!unfitCounts[clientId]) unfitCounts[clientId] = {};
        unfitCounts[clientId][produtoId] = (unfitCounts[clientId][produtoId] || 0) + 1;
      });
    }

    const itemsToPack: any[] = [];
    const itemsToSaldo: { clienteId: string; itens: { produtoId: string; quantidade: number }[] }[] = [];

    routeClients.forEach((client, index) => {
      const cItems = clientItems[client.id] || [];
      const clientSaldos: { produtoId: string; quantidade: number }[] = [];

      cItems.forEach((item) => {
        const unfitQty = unfitCounts[client.id]?.[item.produtoId] || 0;
        const packedQty = item.quantidade - unfitQty;

        if (packedQty > 0) {
          itemsToPack.push({
            produtoId: item.produtoId,
            clienteId: client.id,
            quantidade: packedQty,
            ordemDescarga: index + 1,
          });
        }

        if (unfitQty > 0) {
          clientSaldos.push({
            produtoId: item.produtoId,
            quantidade: unfitQty,
          });
        }
      });

      if (clientSaldos.length > 0) {
        itemsToSaldo.push({
          clienteId: client.id,
          itens: clientSaldos,
        });
      }
    });

    return { itemsToPack, itemsToSaldo };
  };

  const handleSave = async () => {
    if (!selectedVehicle) {
      alert("Selecione um veículo.");
      return;
    }

    const { itemsToPack, itemsToSaldo } = getPackedAndUnfitItems();

    if (itemsToPack.length === 0 && itemsToSaldo.length === 0) {
      alert("Adicione pelo menos um item.");
      return;
    }

    if (itemsToPack.length === 0) {
      alert("Nenhum item coube no carregamento. Revise a cubagem antes de salvar.");
      return;
    }

    const totalUnfit = itemsToSaldo.reduce((acc, c) => acc + c.itens.reduce((sum, i) => sum + i.quantidade, 0), 0);
    if (totalUnfit > 0) {
      const confirmSaldo = confirm(`Existem ${totalUnfit} itens que não couberam no veículo.\n\nDeseja gerar pedidos de Saldo para estes itens automaticamente?`);
      if (!confirmSaldo) return;
    }

    setIsSaving(true);

    const payload = {
      idVeiculo: selectedVehicle,
      rotaJson: {
        distance: totalDistance,
        stops: routeClients.map((c) => ({ id: c.id, nome: c.nome })),
      },
      items: itemsToPack,
      pedidoIds: Array.from(selectedIds),
      saldoData: itemsToSaldo.length > 0 ? itemsToSaldo : undefined,
    };

    let res;
    if (initialCarregamentoId) {
      res = await updateCarregamento(initialCarregamentoId, payload);
    } else {
      res = await createCarregamento(payload);
    }

    if (res.success) {
      alert(initialCarregamentoId ? "Carregamento atualizado com sucesso!" : "Carregamento criado com sucesso!");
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
    <div className="flex flex-col h-full overflow-hidden bg-zinc-50 relative">

      <Dialog open={iaModalOpen} onOpenChange={(open) => { setIaModalOpen(open); if(!open) { setIaGroups(null); setIaVehicleSelections({}); setPreviewGroup(null); } }}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>🪄 Agrupamento Inteligente (IA)</DialogTitle>
            <DialogDescription>
              O sistema dividirá os pedidos pendentes em grupos lógicos por região/cidade.
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto pr-2">
            {!iaGroups ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-4">
                <p className="text-sm text-zinc-600 max-w-md text-center">
                  A Inteligência Artificial criará rotas automáticas considerando o tamanho e peso máximo do veículo selecionado, dando prioridade para os pedidos com mais itens.
                </p>
                <Button onClick={handleGerarGruposIA} disabled={iaLoading} className="bg-blue-600 hover:bg-blue-700 text-white mt-4">
                  {iaLoading ? "Analisando..." : "Gerar Grupos de Pedidos"}
                </Button>
              </div>
            ) : previewGroup ? (
              <div className="flex flex-col h-full space-y-4">
                 <div className="flex items-center justify-between">
                    <h3 className="font-bold text-lg text-zinc-800 flex items-center gap-2">
                       <MapIcon className="w-5 h-5 text-orange-600" />
                       Pré-visualização da Rota
                    </h3>
                    <Button variant="outline" size="sm" onClick={() => setPreviewGroup(null)}>Voltar para Lista</Button>
                 </div>
                 <div className="flex-1 min-h-[400px] border rounded-xl overflow-hidden relative">
                    <RouteMap 
                      clients={allMapClients}
                      selectedClientIds={["depot", ...previewGroup.stops.map(s => s.clienteId)]}
                      onRouteCalculated={() => {}}
                      readOnly={true}
                    />
                 </div>
              </div>
            ) : (
              <div className="space-y-6">
                {iaGroups.map((group, idx) => {
                  const selectedVId = iaVehicleSelections[group.id];
                  const selectedV = vehicles.find(v => v.id === selectedVId);
                  const isOverweight = selectedV && Number(selectedV.capacidadeKg) < group.totalWeight;
                  
                  return (
                    <div key={group.id} className="border rounded-xl p-4 bg-white shadow-sm">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-bold text-lg text-zinc-800">Rota {idx + 1}</h3>
                          <p className="text-sm text-zinc-500">{group.stops.length} paradas ({(group.distance / 1000).toFixed(1)} km aprox.)</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Select value={selectedVId || ""} onValueChange={val => setIaVehicleSelections(prev => ({...prev, [group.id]: val || ""}))}>
                            <SelectTrigger className={`w-64 h-8 text-xs ${isOverweight ? 'border-red-400 ring-1 ring-red-400' : ''}`}>
                              <SelectValue placeholder="Selecione o Veículo" />
                            </SelectTrigger>
                            <SelectContent>
                              {vehicles.map(v => (
                                <SelectItem key={v.id} value={v.id}>
                                  {v.descricao} ({v.capacidadeKg}kg)
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <div className={`text-xs font-semibold ${isOverweight ? 'text-red-600' : 'text-zinc-600'}`}>
                            Peso da Carga: {group.totalWeight.toLocaleString()} kg
                            {isOverweight && " (EXCEDIDO!)"}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap gap-2 mt-2">
                        {group.stops.map(stop => (
                          <span key={stop.clienteId} className="px-2 py-1 bg-zinc-100 border text-[11px] rounded-md font-medium text-zinc-700 truncate max-w-[200px]" title={stop.nome}>
                            {stop.nome}
                          </span>
                        ))}
                      </div>
                      <div className="mt-4 pt-3 border-t">
                        <Button variant="outline" size="sm" className="h-7 text-xs flex items-center gap-1 text-zinc-600 hover:text-orange-600 hover:bg-orange-50" onClick={() => setPreviewGroup(group)}>
                           <MapIcon className="w-3.5 h-3.5" />
                           Ver no Mapa
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="mt-4 pt-4 border-t">
            <Button variant="outline" onClick={() => setIaModalOpen(false)}>Cancelar</Button>
            {iaGroups && (
              <Button onClick={handleSalvarGruposIA} disabled={iaLoading} className="bg-blue-600 hover:bg-blue-700 text-white">
                {iaLoading ? "Salvando..." : "Confirmar e Salvar Rotas"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex h-full w-full overflow-hidden bg-white border border-zinc-200 rounded-2xl shadow-sm">
      
      {step === 1 ? (
        <>
          {/* PASSO 1 ESQUERDA: Mesa de Operações (Pedidos) */}
          <div className={`${isSidebarOpen ? 'w-[580px]' : 'w-0'} transition-all duration-300 ease-in-out shrink-0 flex flex-col border-r bg-white h-full shadow-sm z-10 overflow-hidden relative`}>
            <div className="w-[580px] h-full flex flex-col">
              <div className="p-3 border-b space-y-2 shrink-0 bg-white">
              {/* BARRA DE BUSCA E FILTROS */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-[10px] font-bold font-mono">#</span>
                    <Input
                      placeholder="Nº pedido ERP..."
                      value={erpIdFilter}
                      onChange={(e) => setErpIdFilter(e.target.value)}
                      className="h-8 text-xs bg-zinc-50 border-zinc-200 focus:bg-white focus:ring-1 focus:ring-orange-500 transition-all pl-6 font-mono placeholder:text-zinc-400 placeholder:font-sans w-full"
                    />
                    {erpIdFilter && (
                      <button
                        onClick={() => setErpIdFilter("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 text-sm leading-none"
                      >×</button>
                    )}
                  </div>
                  <div className="relative flex-[2]">
                    <Input
                      placeholder="Pesquisar cliente..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-8 text-xs bg-zinc-50 border-zinc-200 focus:bg-white focus:ring-1 focus:ring-orange-500 transition-all placeholder:text-zinc-400"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 text-sm leading-none"
                      >×</button>
                    )}
                  </div>
                </div>
                
                <div className="flex justify-between items-center mt-2">
                  <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[11px] gap-0.5 w-[220px]">
                    <button
                      type="button"
                      onClick={() => setStatusFilter("todos")}
                      className={`flex-1 py-1 rounded-md font-medium text-center transition-all ${statusFilter === "todos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}`}
                    >
                      Todos ({counts.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("prontos")}
                      className={`flex-1 py-1 rounded-md font-medium text-center transition-all ${statusFilter === "prontos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}`}
                    >
                      Prontos ({counts.prontos})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("incompletos")}
                      className={`flex-1 py-1 rounded-md font-medium text-center transition-all ${statusFilter === "incompletos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}`}
                    >
                      Erros ({counts.incompletos})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Ordenar:</span>
                    <select value={sortOption} onChange={(e: any) => setSortOption(e.target.value)} className="h-6 text-[11px] border border-zinc-200 bg-white w-[130px] font-medium shadow-sm rounded">
                      <option value="erpId">Nº do Pedido</option>
                      <option value="dataDesc">Mais Recentes</option>
                      <option value="dataAsc">Mais Antigos</option>
                      <option value="clienteAsc">Cliente A-Z</option>
                      <option value="clienteDesc">Cliente Z-A</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="flex gap-2 pt-1">
                {counts.incompletos > 0 && (
                  <Button
                    variant="outline"
                    className="flex-1 text-[11px] h-8 font-semibold border-rose-300 text-rose-600 hover:bg-rose-50"
                    disabled={isReprocessing}
                    onClick={async () => {
                      setIsReprocessing(true);
                      setReprocessMsg(null);
                      try {
                        const res = await fetch("/api/pedidos/reprocessar", { method: "POST" });
                        const data = await res.json();
                        if (data.ok) {
                          setReprocessMsg(`✅ ${data.pedidosResolvidos} resolvidos, ${data.pedidosParciais} parciais, ${data.pedidosSemMelhora} sem melhora`);
                          const peds = await getPedidos(initialCarregamentoId);
                          setOrdersList(peds);
                        } else {
                          setReprocessMsg(`❌ Erro: ${data.error}`);
                        }
                      } finally {
                        setIsReprocessing(false);
                      }
                    }}
                  >
                    {isReprocessing ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <AlertCircle className="w-3.5 h-3.5 mr-1" />}
                    {isReprocessing ? "Reprocessando..." : `Erros (${counts.incompletos})`}
                  </Button>
                )}
                <Button 
                  className="flex-1 text-white hover:opacity-90 text-[11px] h-8 font-semibold"
                  style={{ backgroundColor: '#18181b', color: 'white' }}
                  onClick={() => setSelectedIds(new Set(ordersList.filter(p => p.status === "pronto").map(p => p.id)))}
                >
                  Prontos
                </Button>
                <Button 
                  className="flex-1 bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/20 shadow-lg text-[11px] h-8 font-semibold"
                  disabled={!selectedVehicle}
                  onClick={() => setIaModalOpen(true)}
                  title={!selectedVehicle ? "Selecione o veículo primeiro" : ""}
                >
                  <BrainCircuit className="w-3.5 h-3.5 mr-1" />
                  IA
                </Button>
                <Button 
                  className="flex-1 bg-orange-500 text-white hover:bg-orange-600 shadow-orange-500/20 shadow-lg text-[11px] h-8 font-semibold"
                  disabled={selectedIds.size === 0 || !selectedVehicle}
                  onClick={handleProceedToStep2}
                  style={{ backgroundColor: (selectedIds.size > 0 && selectedVehicle) ? '#f97316' : '#fdba74', color: 'white' }}
                >
                  <RouteIcon className="w-3.5 h-3.5 mr-1" />
                  {initialCarregamentoId ? `Atualizar` : `Cubagem`}
                </Button>
              </div>

              {reprocessMsg && (
                <div className={`text-[11px] px-3 py-2 rounded-lg font-medium mt-1 ${reprocessMsg.startsWith('✅') ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                  {reprocessMsg}
                </div>
              )}

              <div className="space-y-2 pt-3 border-t">
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider block">
                  Selecione o Veículo para Rota/IA:
                </label>
                <Select value={selectedVehicle} onValueChange={(val) => setSelectedVehicle(val || "")}>
                  <SelectTrigger className="w-full bg-white border border-zinc-200">
                    <SelectValue placeholder="-- Selecione o Caminhão --">
                      {selectedVehicle ? (
                        (() => {
                          const v = vehicles.find(x => x.id === selectedVehicle);
                          return v ? `${v.descricao} ${v.capacidadeKg ? `(${Number(v.capacidadeKg)} kg)` : ""}` : undefined;
                        })()
                      ) : undefined}
                    </SelectValue>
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

              {prePackingResult && (
                <div className="bg-zinc-50 border border-zinc-200 p-2.5 rounded-xl space-y-2 text-xs shadow-sm mx-3">
                  <div className="flex justify-between items-center">
                    <p className="font-bold text-zinc-800 tracking-tight flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse inline-block"></span>
                      Pré-cálculo de Ocupação 3D
                    </p>
                    {prePackingResult.isFullyPacked ? (
                      <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md font-semibold text-[10px] border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        Cabe Tudo
                      </span>
                    ) : (
                      <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md font-semibold text-[10px] border border-rose-200 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                        Não Cabe
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 text-[10px]">
                      <span>Ocupação de Espaço (Baú)</span>
                      <span className="font-medium text-zinc-800">
                        {prePackingResult.occupancy.toFixed(1)}% ({((prePackingResult.totalVolumePacked) / 1000000).toFixed(2)}m³ / {((prePackingResult.vehicleVolume) / 1000000).toFixed(2)}m³)
                      </span>
                    </div>
                    <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden flex">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          prePackingResult.isFullyPacked 
                            ? (prePackingResult.occupancy > 85 ? "bg-orange-500" : "bg-emerald-500") 
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${Math.min(prePackingResult.occupancy, 100)}%` }}
                      />
                    </div>
                  </div>
                  {prePackingResult.weightCapacity > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-500 text-[10px]">
                        <span>Capacidade de Peso</span>
                        <span className={`font-medium ${prePackingResult.weightLimitExceeded ? "text-rose-600 font-bold" : "text-zinc-800"}`}>
                          {prePackingResult.totalWeightPacked.toLocaleString('pt-BR')} kg / {prePackingResult.weightCapacity.toLocaleString('pt-BR')} kg ({((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden flex">
                        <div 
                          className={`h-full transition-all duration-300 ${prePackingResult.weightLimitExceeded ? "bg-rose-500" : "bg-zinc-800"}`}
                          style={{ width: `${Math.min((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {!prePackingResult.isFullyPacked && (
                    <div className="bg-rose-50/50 border border-rose-100 p-1.5 rounded-lg text-rose-800 text-[10px] flex items-center gap-1.5 font-medium mt-1">
                      <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                      Atenção: {prePackingResult.unfitCount} volumes não cabem!
                    </div>
                  )}
                </div>
              )}
            </div>

            <ScrollArea className="flex-1 p-3">
              <div className="space-y-2 pb-4">
                {filteredOrders.length === 0 && (
                  <div className="text-center py-12 text-zinc-400">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    Nenhum pedido encontrado.
                  </div>
                )}
                {visibleOrders.map(pedido => {
                  const isReady = pedido.status === "pronto" || pedido.status === "em_rota";
                  const isSelected = selectedIds.has(pedido.id);
                  const dataEmissao = pedido.dataEmissao ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(pedido.dataEmissao)) : null;

                  return (
                    <div
                      key={pedido.id}
                      onClick={() => isReady ? toggleSelection(pedido.id) : handleOpenResolution(pedido)}
                      className={`px-3 py-2.5 border rounded-xl transition-all duration-150 cursor-pointer flex items-center gap-3 ${
                        isReady
                          ? isSelected
                            ? "border-orange-400 bg-orange-50 ring-1 ring-orange-400"
                            : "border-zinc-200 bg-white hover:border-orange-300 hover:bg-orange-50/40"
                          : "border-red-200 bg-red-50/20 hover:border-red-300"
                      }`}
                    >
                      {/* Checkbox visual */}
                      <div className={`w-5 h-5 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors ${
                        isSelected ? "bg-orange-500 border-orange-500" : isReady ? "border-zinc-300" : "border-red-300"
                      }`}>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                      </div>

                      {/* Conteúdo principal */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-900 text-xs tracking-tight">
                            #{pedido.erpId}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {dataEmissao && (
                              <span className="text-[10px] text-zinc-400 font-mono">{dataEmissao}</span>
                            )}
                            {isReady ? (
                              <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                                <CheckCircle2 className="w-2.5 h-2.5" /> Pronto
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 bg-red-100 text-red-700 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                                <AlertTriangle className="w-2.5 h-2.5" /> Incompleto
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 mt-1">
                          <div className="flex items-center gap-1 text-zinc-600 min-w-0">
                            <User className="w-3 h-3 shrink-0 opacity-50" />
                            <span className="text-[11px] font-medium truncate" title={pedido.cliente?.nome || pedido.clienteNome || ""}>
                              {pedido.cliente?.nome || pedido.clienteNome || "Cliente Desconhecido"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-zinc-400 shrink-0">
                            <Package className="w-3 h-3" />
                            <span className="text-[11px]">{pedido.totalItens} vol.</span>
                          </div>
                        </div>
                      </div>

                      {/* Info Extra e Ação */}
                      <div className="shrink-0 flex flex-col items-end justify-between ml-2">
                        <div className="flex items-center gap-1 mb-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100" 
                            onClick={(e) => { e.stopPropagation(); window.open(`/pedidos/${pedido.id}`, '_blank'); }}
                            title="Ver Detalhes do Pedido"
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          {!isReady && (
                            <span className="text-[9px] text-red-600 font-semibold flex items-center gap-1 bg-red-50 px-1 py-0.5 rounded border border-red-100">
                              <HelpCircle className="size-3" /> Resolver
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-0.5 mt-auto text-right">
                          {pedido.cliente?.cidade && (
                            <span className="text-[10px] text-zinc-500 font-medium truncate max-w-[90px]" title={pedido.cliente.cidade}>
                              {pedido.cliente.cidade}
                            </span>
                          )}
                          {(() => {
                            const lat = pedido.cliente?.lat ? Number(pedido.cliente.lat) : 0;
                            const lng = pedido.cliente?.lng ? Number(pedido.cliente.lng) : 0;
                            if (empresaPerfil && lat && lng) {
                              const dist = getHaversineDistance(empresaPerfil.lat, empresaPerfil.lng, lat, lng) / 1000;
                              return (
                                <span className="text-[10px] text-orange-600 font-bold bg-orange-50 px-1.5 py-0.5 rounded flex items-center gap-1 border border-orange-100/50">
                                  <RouteIcon className="size-2.5" /> {dist.toFixed(1)} km
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Paginação */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 pb-3 px-1">
                  <span className="text-[11px] text-zinc-400 font-medium">
                    {((currentPage - 1) * PAGE_SIZE) + 1}–{Math.min(currentPage * PAGE_SIZE, sortedFilteredOrders.length)} de {sortedFilteredOrders.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="w-7 h-7 flex items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold transition-all"
                    >
                      ‹
                    </button>
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                      // Sliding window of pages
                      let pageNum: number;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`w-7 h-7 flex items-center justify-center rounded-lg text-xs font-bold transition-all ${
                            currentPage === pageNum
                              ? "bg-orange-500 text-white border border-orange-500"
                              : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="w-7 h-7 flex items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-bold transition-all"
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>

        {/* PASSO 1 DIREITA: Mapa Roteirizador */}
          <div className="flex-1 min-w-0 relative" style={{ display: 'grid', gridTemplateRows: '1fr' }}>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="absolute top-4 left-4 z-[1000] bg-white/95 backdrop-blur-sm border-zinc-200/50 hover:bg-white shadow-sm"
              title={isSidebarOpen ? "Ocultar Painel de Pedidos" : "Mostrar Painel de Pedidos"}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-4 h-4 text-zinc-600" /> : <PanelLeftOpen className="w-4 h-4 text-zinc-600" />}
            </Button>
            {selectedIds.size > 0 && totalDistance > 0 && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-zinc-200/50 flex items-center gap-6 min-w-max transition-all animate-in fade-in slide-in-from-top-4">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Ida (Trajeto)</span>
                  <span className="font-semibold text-zinc-900 text-sm">{(totalDistance / 1000).toFixed(2)} km</span>
                </div>
                <div className="w-px h-8 bg-zinc-200"></div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Volta (Retorno)</span>
                  <span className="font-semibold text-zinc-900 text-sm">{(distanceInfo.returnDist / 1000).toFixed(2)} km</span>
                </div>
                <div className="w-px h-8 bg-zinc-200"></div>
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-bold text-orange-500">Total Percorrido</span>
                  <span className="font-bold text-orange-600 text-base leading-none">{(distanceInfo.totalWithReturn / 1000).toFixed(2)} <span className="text-[10px]">km</span></span>
                </div>
                {distanceInfo.fuelEst !== null && (
                  <>
                    <div className="w-px h-8 bg-zinc-200"></div>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase font-bold text-emerald-500">Combustível Est.</span>
                      <span className="font-bold text-emerald-600 text-base leading-none">{distanceInfo.fuelEst.toFixed(1)} <span className="text-[10px]">L</span></span>
                      <span className="text-[9px] text-emerald-600/70 font-medium">Ref: {distanceInfo.veiculoConsumo} km/l</span>
                    </div>
                  </>
                )}
              </div>
            )}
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
                  
                  <div className="w-full max-w-[400px]">
                    <Button 
                      size="lg" 
                      className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold relative overflow-hidden transition-all duration-300"
                      onClick={handleGenerateVisualization}
                      disabled={isCalculating}
                      style={{ backgroundColor: isCalculating ? '#fed7aa' : '#f97316' }}
                    >
                      {isCalculating && (
                        <div 
                          className="absolute left-0 top-0 h-full bg-orange-600 transition-all duration-300" 
                          style={{ width: `${packingProgress}%` }}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center">
                        {isCalculating ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Otimizando com IA ({packingProgress}%)...
                          </>
                        ) : "Simular Carregamento Otimizado"}
                      </span>
                    </Button>
                  </div>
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
                    <SearchableSelect
                      value={resClienteId}
                      onChange={setResClienteId}
                      placeholder="Pesquisar cliente..."
                      items={clients.map(c => ({ id: c.id, label: c.nome }))}
                    />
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
                              Item #{idx + 1} — {item.produtoErpDescricao || "Sem Descrição"} {item.produtoErpCodigo ? `(Cód: ${item.produtoErpCodigo})` : ""}
                            </span>
                            <span className="text-zinc-500 font-semibold">{item.quantidade} un</span>
                          </div>
                          
                          <div className="grid grid-cols-1 gap-1">
                            <label className="text-xs text-zinc-500">Mapear para Produto local:</label>
                            <div className="flex flex-col">
                              <SearchableSelect
                                value={resItens[item.id] || ""}
                                onChange={(val) => setResItens(prev => ({ ...prev, [item.id]: val }))}
                                placeholder="Pesquisar produto..."
                                items={products.map(p => ({
                                  id: p.id,
                                  label: `${p.descricao} ${p.sku ? `(SKU: ${p.sku})` : ""}`
                                }))}
                              />
                              <div className="flex justify-end">
                                <QuickAddProductDialog
                                  item={item}
                                  onCreated={(newProduct) => {
                                    setProducts(prev => [...prev, newProduct]);
                                    setResItens(prev => ({ ...prev, [item.id]: newProduct.id }));
                                  }}
                                />
                              </div>
                            </div>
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
    </div>
  );
}

