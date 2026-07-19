"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { RouteMap, ClientMapData } from "@/components/maps/RouteMap";
import { getClients } from "@/lib/actions/clients";
import { getProducts, saveProduct } from "@/lib/actions/products";
import { getVehicles } from "@/lib/actions/vehicles";
import { createCarregamento, updateCarregamento, getCarregamentoById, getCarregamentoPedidos } from "@/lib/actions/carregamentos";
import { getPedidos, resolverErroPedido, gerarPedidoDeSaldo } from "@/lib/actions/pedidos";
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
                    value === item.id ? "bg-primary/10 text-primary font-medium" : "text-zinc-700"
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
      <DialogTrigger render={<Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-primary hover:text-primary hover:bg-primary/10 mt-1" />}>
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
          <Button disabled={isSaving} onClick={handleSave} className="bg-primary hover:bg-primary/90 text-white">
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
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === "all" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab("all")}
              >
                Todos os Produtos
              </button>
              <button
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${activeTab === "selected" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActiveTab("selected")}
              >
                Selecionados
                {hasItems && (
                  <span className="bg-primary/20 text-primary text-[10px] px-2 py-0.5 rounded-full font-bold">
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
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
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
                              <span className="bg-primary text-white font-bold text-xs px-2.5 py-1 rounded-lg">
                                {currentQty} un
                              </span>
                            ) : (
                              <span className="text-xs text-primary font-semibold group-hover:underline">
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
                            <span className="text-sm font-bold text-primary">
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
  const [statusFilter, setStatusFilter] = useState<"todos" | "prontos" | "incompletos" | "saldos">("todos");
  const [sortOption, setSortOption] = useState<"erpId" | "dataDesc" | "dataAsc" | "clienteAsc" | "clienteDesc" | "volumeDesc" | "volumeAsc">("erpId");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [colWidth, setColWidth] = useState(360);
  const isResizingRef = React.useRef(false);
  const startXRef = React.useRef(0);
  const startWidthRef = React.useRef(360);
  const currentWidthRef = React.useRef(360);
  const [isGerandoSaldo, setIsGerandoSaldo] = useState(false);

  // Persiste/restaura largura no localStorage
  React.useEffect(() => {
    const saved = localStorage.getItem("mesaColWidth");
    if (saved) {
      const w = Number(saved);
      setColWidth(w);
      currentWidthRef.current = w;
    }
  }, []);

  const handleResizeStart = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRef.current = true;
    startXRef.current = e.clientX;
    startWidthRef.current = currentWidthRef.current;

    const onMove = (ev: MouseEvent) => {
      if (!isResizingRef.current) return;
      const delta = ev.clientX - startXRef.current;
      const newWidth = Math.max(260, Math.min(560, startWidthRef.current + delta));
      currentWidthRef.current = newWidth;
      setColWidth(newWidth);
    };
    const onUp = () => {
      isResizingRef.current = false;
      localStorage.setItem("mesaColWidth", String(currentWidthRef.current));
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, []);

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

  // Modal de Detalhes do Pedido
  const [detailPedido, setDetailPedido] = useState<PedidoInfo | null>(null);

  // Handler: Gerar Pedido de Saldo a partir dos itens não empacotados
  const handleGerarSaldo = useCallback(async () => {
    if (!packingResult || packingResult.unfit.length === 0) return;

    // unfit items são strings no formato "produtoId__clienteId__stopId__qtd"
    // Computa quantos volumes ficaram de fora por (clienteId, produtoId)
    const unfitCounts: Record<string, Record<string, number>> = {};
    packingResult.unfit.forEach((boxName: string) => {
      const parts = boxName.split("__");
      const produtoId = parts[0];
      const clientId = parts[1];
      if (!unfitCounts[clientId]) unfitCounts[clientId] = {};
      unfitCounts[clientId][produtoId] = (unfitCounts[clientId][produtoId] || 0) + 1;
    });

    // Usa ordersList (fonte de verdade com IDs completos) para mapear (clienteId, produtoId) → pedidoItemId
    const saldoPorPedido: Record<string, { itemId: string; qtdFora: number }[]> = {};
    const selectedOrders = ordersList.filter(o => selectedIds.has(o.id));

    // DEBUG: inspecionar os dados para diagnóstico
    console.log("[SALDO DEBUG] unfitCounts:", unfitCounts);
    console.log("[SALDO DEBUG] selectedOrders clientes:", selectedOrders.map(o => ({ id: o.id, clienteId: o.cliente?.id, itens: o.itens.map(i => ({ id: i.id, produtoId: i.produtoId })) })));

    for (const [clientId, prodMap] of Object.entries(unfitCounts)) {
      // Pedidos selecionados que pertencem a este cliente
      const pedidosDoCliente = selectedOrders.filter(o => o.cliente?.id === clientId);

      for (const [produtoId, qtdFora] of Object.entries(prodMap)) {
        if (qtdFora <= 0) continue;
        // Busca o pedidoItem correspondente
        for (const pedido of pedidosDoCliente) {
          const item = pedido.itens.find((i: any) => i.produtoId === produtoId);
          if (!item?.id) continue;
          if (!saldoPorPedido[pedido.id]) saldoPorPedido[pedido.id] = [];
          const jaAdicionado = saldoPorPedido[pedido.id].find(e => e.itemId === item.id);
          if (!jaAdicionado) {
            saldoPorPedido[pedido.id].push({ itemId: item.id, qtdFora });
          }
          break;
        }
      }
    }

    if (Object.keys(saldoPorPedido).length === 0) {
      alert("Não foi possível mapear os itens fora do baú. Certifique-se de que todos os produtos estão mapeados no catálogo.");
      return;
    }

    setIsGerandoSaldo(true);
    try {
      let totalGerado = 0;
      for (const [pedidoOrigemId, itensFora] of Object.entries(saldoPorPedido)) {
        if (itensFora.length === 0) continue;
        const res = await gerarPedidoDeSaldo({ pedidoOrigemId, itensFora });
        if (!res.success) {
          alert(`Erro ao gerar saldo para pedido ${pedidoOrigemId}: ${res.error}`);
        } else {
          totalGerado++;
        }
      }
      if (totalGerado > 0) {
        const peds = await getPedidos(initialCarregamentoId);
        setOrdersList(peds as any);
        alert(`✅ ${totalGerado} pedido(s) de saldo gerado(s)! Os itens que não couberam estão na Mesa de Operações aguardando próxima roteirização.`);
      }
    } finally {
      setIsGerandoSaldo(false);
    }
  }, [packingResult, ordersList, selectedIds, initialCarregamentoId]);

  // ─── CARGA INICIAL DOS DADOS ──────────────────────────────────────────────

  const getPedidoPeso = (pedido: PedidoInfo) => {
    return pedido.itens.reduce((acc, item) => {
      const prod = products.find(p => p.id === item.produtoId);
      const peso = Number(prod?.pesoKg || prod?.peso || 0);
      return acc + (peso * item.quantidade);
    }, 0);
  };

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
        return matchesSearch && matchesErpId && pedido.status === "pronto" && !(pedido as any).isSaldo;
      }
      if (statusFilter === "incompletos") {
        return matchesSearch && matchesErpId && pedido.status !== "pronto";
      }
      if (statusFilter === "saldos") {
        return matchesSearch && matchesErpId && !!(pedido as any).isSaldo;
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
      } else if (sortOption === "volumeDesc") {
        const diff = (b.totalItens || 0) - (a.totalItens || 0);
        if (diff !== 0) return diff;
      } else if (sortOption === "volumeAsc") {
        const diff = (a.totalItens || 0) - (b.totalItens || 0);
        if (diff !== 0) return diff;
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
  }, [filteredOrders, selectedIds, sortOption, products]);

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

  // Pedidos prontos selecionados (ordenados pela distância do cliente até o depósito)
  const selectedReadyOrders = useMemo(() => {
    const arr = Array.from(selectedIds)
      .map(id => ordersList.find(p => p.id === id && (p.status === "pronto" || p.status === "em_rota")))
      .filter((p): p is PedidoInfo => p !== undefined);

    if (empresaPerfil?.lat && empresaPerfil?.lng) {
      const depotLat = Number(empresaPerfil.lat);
      const depotLng = Number(empresaPerfil.lng);
      arr.sort((a, b) => {
        const latA = Number(a.cliente?.lat || 0);
        const lngA = Number(a.cliente?.lng || 0);
        const latB = Number(b.cliente?.lat || 0);
        const lngB = Number(b.cliente?.lng || 0);
        
        // Se algum não tiver coordenada, joga pro final
        if (!latA) return 1;
        if (!latB) return -1;

        const distA = getHaversineDistance(depotLat, depotLng, latA, lngA);
        const distB = getHaversineDistance(depotLat, depotLng, latB, lngB);
        return distA - distB;
      });
    }

    return arr;
  }, [ordersList, selectedIds, empresaPerfil]);

  // Clientes da rota selecionada (ordenados pela distância a partir do depósito)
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

    if (empresaPerfil?.lat && empresaPerfil?.lng) {
      const depotLat = Number(empresaPerfil.lat);
      const depotLng = Number(empresaPerfil.lng);
      list.sort((a, b) => {
        const distA = getHaversineDistance(depotLat, depotLng, a.lat, a.lng);
        const distB = getHaversineDistance(depotLat, depotLng, b.lat, b.lng);
        return distA - distB;
      });
    }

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

  // ─── SUGESTÕES AUTOMÁTICAS: pedidos na mesma rota (raio 300km) ───────────
  const pedidosSugeridos = useMemo(() => {
    if (totalDistance < 100_000) return [];
    if (selectedIds.size === 0) return [];
    const rotaCoords = selectedReadyOrders
      .map(o => o.cliente)
      .filter(c => c?.lat && c?.lng)
      .map(c => ({ lat: Number(c!.lat), lng: Number(c!.lng) }));
    if (rotaCoords.length === 0) return [];
    const RAIO_KM = 300_000;
    
    const validOrders = ordersList.filter(pedido => {
      if (selectedIds.has(pedido.id)) return false;
      if (pedido.status !== "pronto") return false;
      if ((pedido as any).isSaldo) return false;
      if (!pedido.cliente?.lat || !pedido.cliente?.lng) return false;
      const lat2 = Number(pedido.cliente.lat);
      const lng2 = Number(pedido.cliente.lng);
      return rotaCoords.some(({ lat, lng }) => getHaversineDistance(lat, lng, lat2, lng2) <= RAIO_KM);
    });

    // Ordenar os pedidos pela distância em relação ao depósito (empresaPerfil)
    if (empresaPerfil?.lat && empresaPerfil?.lng) {
      const depotLat = Number(empresaPerfil.lat);
      const depotLng = Number(empresaPerfil.lng);
      
      validOrders.sort((a, b) => {
        const distA = getHaversineDistance(depotLat, depotLng, Number(a.cliente!.lat), Number(a.cliente!.lng));
        const distB = getHaversineDistance(depotLat, depotLng, Number(b.cliente!.lat), Number(b.cliente!.lng));
        return distA - distB;
      });
    }

    return validOrders.slice(0, 8);
  }, [ordersList, selectedIds, selectedReadyOrders, totalDistance, empresaPerfil]);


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
              // Inclui id e pedidoId para que handleGerarSaldo possa identificar os itens no DB
              itemsMap[cId as string].push({
                produtoId: item.produtoId,
                quantidade: item.quantidade,
                id: item.id,
                pedidoId: order.id,
              } as any);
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
                       <MapIcon className="w-5 h-5 text-primary" />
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
                        <Button variant="outline" size="sm" className="h-7 text-xs flex items-center gap-1 text-zinc-600 hover:text-primary hover:bg-primary/10" onClick={() => setPreviewGroup(group)}>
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

      {/* ─── MODAL DE DETALHES DO PEDIDO ─── */}
      {detailPedido && (() => {
        const ped = detailPedido;
        const peso = getPedidoPeso(ped);
        const distM = empresaPerfil && ped.cliente?.lat && ped.cliente?.lng
          ? getHaversineDistance(
              Number(empresaPerfil.lat), Number(empresaPerfil.lng),
              Number(ped.cliente.lat), Number(ped.cliente.lng)
            )
          : null;
        const isReady = ped.status === "pronto" || ped.status === "em_rota";

        return (
          <Dialog open={!!detailPedido} onOpenChange={(o) => { if (!o) setDetailPedido(null); }}>
            <DialogContent className="sm:max-w-[580px] p-0 overflow-hidden">
              {/* Header */}
              <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${isReady ? "bg-emerald-50" : "bg-red-50"}`}>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Pedido</p>
                  <h2 className="text-2xl font-extrabold text-zinc-900 tracking-tight">#{ped.erpId}</h2>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {isReady ? (
                    <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Pronto para Expedir
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 bg-red-100 text-red-800 text-xs font-bold px-2.5 py-1 rounded-full border border-red-200">
                      <AlertTriangle className="w-3.5 h-3.5" /> Pendente de Correção
                    </span>
                  )}
                  {ped.dataEmissao && (
                    <span className="text-[11px] text-zinc-500 font-mono">
                      Emitido em {new Date(ped.dataEmissao).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
                {/* Cliente + Distância */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Cliente</p>
                    <p className="font-extrabold text-zinc-900 text-sm leading-snug">{ped.cliente?.nome || ped.clienteNome || "—"}</p>
                    {ped.cliente?.cidade && <p className="text-[11px] text-zinc-500 mt-0.5">{ped.cliente.cidade}</p>}
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Distância do Depósito</p>
                    {distM !== null ? (
                      <p className="font-extrabold text-zinc-900 text-xl">{(distM / 1000).toFixed(1)} <span className="text-sm font-semibold text-zinc-500">km</span></p>
                    ) : (
                      <p className="text-zinc-400 text-sm">Sem coordenadas</p>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Volumes</p>
                    <p className="font-extrabold text-zinc-900 text-2xl mt-0.5">{ped.totalItens}</p>
                    <p className="text-[10px] text-zinc-500">itens/caixas</p>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Peso Total</p>
                    <p className="font-extrabold text-zinc-900 text-2xl mt-0.5">{peso.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</p>
                    <p className="text-[10px] text-zinc-500">kg</p>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Produtos</p>
                    <p className="font-extrabold text-zinc-900 text-2xl mt-0.5">{ped.itens.length}</p>
                    <p className="text-[10px] text-zinc-500">SKUs distintos</p>
                  </div>
                </div>

                {/* Itens */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">Itens do Pedido</p>
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-zinc-50 border-b border-zinc-200">
                        <tr>
                          <th className="text-left px-3 py-2 font-bold text-zinc-500 text-[10px] uppercase">Produto</th>
                          <th className="text-center px-3 py-2 font-bold text-zinc-500 text-[10px] uppercase">Qtd.</th>
                          <th className="text-right px-3 py-2 font-bold text-zinc-500 text-[10px] uppercase">Dim. (cm)</th>
                          <th className="text-right px-3 py-2 font-bold text-zinc-500 text-[10px] uppercase">Peso</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ped.itens.map((item, idx) => {
                          const prod = products.find(p => p.id === item.produtoId);
                          return (
                            <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-zinc-50/60"}>
                              <td className="px-3 py-2">
                                <p className="font-bold text-zinc-800 truncate max-w-[180px]">{prod?.descricao || item.produtoErpDescricao || "—"}</p>
                                {(prod?.sku || item.produtoErpCodigo) && <p className="text-zinc-400 text-[10px]">{prod?.sku || item.produtoErpCodigo}</p>}
                                {!item.produtoId && <span className="text-[10px] text-red-600 font-bold">⚠ Não mapeado</span>}
                              </td>
                              <td className="px-3 py-2 text-center">
                                <span className="font-extrabold text-zinc-900">{item.quantidade}</span>
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-zinc-500">
                                {prod ? `${prod.comprimentoUtil}×${prod.larguraUtil}×${prod.alturaUtil}` : "—"}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-zinc-700">
                                {prod?.pesoKg ? `${(prod.pesoKg * item.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg` : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 border-t bg-zinc-50 flex justify-end">
                <Button variant="outline" size="sm" onClick={() => setDetailPedido(null)}>Fechar</Button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      <div className="flex h-full w-full overflow-hidden">
      
      {step === 1 ? (
        <>
        {/* PASSO 1 ESQUERDA: Mesa de Operações (Kanban) */}
        <div
          style={{ width: colWidth * 2 + 32 }}
          className="flex flex-col bg-transparent relative z-10 shadow-[4px_0_24px_rgba(0,0,0,0.02)] border-r border-zinc-300 shrink-0"
        >
          <div className="flex-1 min-h-0 flex gap-4 p-4">
            
            {/* COLUNA 1: PEDIDOS PENDENTES */}
            <div 
              style={{ width: colWidth }}
              className="flex flex-col bg-white border border-zinc-300 rounded-xl shadow-md shrink-0 overflow-hidden"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id) setSelectedIds(prev => { const n = new Set(prev); n.delete(id); return n; });
              }}
            >
              <div className="p-3 border-b border-zinc-200 space-y-2 shrink-0 bg-white">
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-[10px] font-bold font-mono">#</span>
                      <Input placeholder="Nº pedido..." value={erpIdFilter} onChange={(e) => setErpIdFilter(e.target.value)} className="h-8 text-xs bg-zinc-50 border-zinc-300 font-medium placeholder:text-zinc-400 focus:bg-white focus:ring-1 focus:ring-primary pl-6 w-full" />
                    </div>
                    <div className="relative flex-[2]">
                      <Input placeholder="Pesquisar cliente..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="h-8 text-xs bg-zinc-50 border-zinc-300 font-medium placeholder:text-zinc-400 focus:bg-white focus:ring-1 focus:ring-primary" />
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <div className="flex items-center gap-2">
                      <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="h-6 text-[11px] border border-zinc-200 bg-white w-[100px] font-medium shadow-sm rounded">
                        <option value="todos">Todos Status</option>
                        <option value="prontos">Prontos</option>
                        <option value="incompletos">Com Erros</option>
                        <option value="saldos">💰 Saldos</option>
                      </select>
                      <select value={sortOption} onChange={(e: any) => setSortOption(e.target.value)} className="h-6 text-[11px] border border-zinc-300 bg-white w-[140px] font-bold text-zinc-900 shadow-sm rounded">
                        <option value="erpId">Nº do Pedido</option>
                        <option value="dataDesc">Mais Recentes</option>
                        <option value="dataAsc">Mais Antigos</option>
                        <option value="clienteAsc">Cliente A-Z</option>
                        <option value="clienteDesc">Cliente Z-A</option>
                        <option value="volumeDesc">Maior Volume</option>
                        <option value="volumeAsc">Menor Volume</option>
                      </select>
                    </div>
                    <span className="text-xs font-bold text-zinc-500">{sortedFilteredOrders.filter(o => !selectedIds.has(o.id)).length} pendentes</span>
                  </div>
                </div>
              </div>
              <ScrollArea className="flex-1 p-2">
                <div className="space-y-1.5 pb-4">

                  {/* ── CAIXA AZUL: Sugestões automáticas por proximidade de rota ── */}
                  {pedidosSugeridos.length > 0 && (
                    <div className="mb-2 rounded-xl border border-blue-200 bg-blue-50 p-3 shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5">
                          <RouteIcon className="w-3.5 h-3.5 text-blue-600" />
                          <span className="text-[11px] font-extrabold text-blue-800 uppercase tracking-wide">
                            {pedidosSugeridos.length} pedido{pedidosSugeridos.length > 1 ? "s" : ""} na mesma rota
                          </span>
                        </div>
                        <span className="text-[9px] text-blue-500 font-medium">raio 300 km</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        {pedidosSugeridos.map(pedido => {
                          const distM = empresaPerfil?.lat && pedido.cliente?.lat
                            ? getHaversineDistance(
                                Number(empresaPerfil.lat), Number(empresaPerfil.lng),
                                Number(pedido.cliente.lat), Number(pedido.cliente.lng)
                              )
                            : null;
                          return (
                            <div
                              key={pedido.id}
                              onClick={() => toggleSelection(pedido.id)}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white border border-blue-200 hover:border-blue-400 hover:bg-blue-50 px-2.5 py-1.5 text-left transition-all group cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[11px] font-bold text-blue-900 shrink-0">#{pedido.erpId}</span>
                                <span className="text-[10px] text-zinc-600 truncate">{pedido.cliente?.nome || pedido.clienteNome}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {distM && (
                                  <span className="text-[9px] text-blue-500 font-mono">{(distM / 1000).toFixed(0)} km</span>
                                )}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailPedido(pedido);
                                  }}
                                  className="p-1 rounded-md text-blue-500 hover:bg-blue-200 hover:text-blue-700 transition-colors"
                                  title="Ver detalhes do pedido"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSelection(pedido.id);
                                  }}
                                  className="text-[9px] bg-blue-100 group-hover:bg-blue-500 group-hover:text-white text-blue-700 font-bold px-1.5 py-0.5 rounded-full transition-colors"
                                >
                                  + Adicionar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {sortedFilteredOrders.filter(pedido => !selectedIds.has(pedido.id)).map(pedido => {
                    const isReady = pedido.status === "pronto" || pedido.status === "em_rota";
                    return (
                      <div
                        key={pedido.id}
                        draggable={isReady}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", pedido.id)}
                        onClick={() => isReady ? toggleSelection(pedido.id) : handleOpenResolution(pedido)}
                        className={`px-2.5 py-2 border rounded-lg transition-all duration-150 cursor-grab shadow-sm hover:shadow-md ${
                          isReady ? "border-zinc-300 bg-white hover:border-primary hover:bg-primary/10/60" : "border-red-300 bg-red-50 hover:border-red-400 cursor-pointer"
                        }`}
                      >
                        {/* Linha 1: Nº pedido + Status + Ver */}
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="font-extrabold text-zinc-900 text-[12px] tracking-tight">#{pedido.erpId}</span>
                            {(pedido as any).isSaldo && (
                              <span className="inline-flex items-center gap-0.5 bg-amber-100 text-amber-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border border-amber-300">💰 SALDO</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isReady ? (
                              <span className="inline-flex items-center gap-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full"><CheckCircle2 className="w-2.5 h-2.5" /> Pronto</span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 bg-red-100 text-red-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full"><AlertTriangle className="w-2.5 h-2.5" /> Erro</span>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); setDetailPedido(pedido); }}
                              className="p-0.5 rounded text-zinc-400 hover:text-primary hover:bg-primary/10 transition-colors"
                              title="Ver detalhes"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {/* Linha 2: Nome do cliente */}
                        <div className="mt-0.5">
                          <span className="text-[11px] font-bold text-zinc-700 block truncate">{pedido.cliente?.nome || pedido.clienteNome || "—"}</span>
                        </div>
                        {/* Linha 3: Data + Vol + Peso */}
                        <div className="mt-1 flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-zinc-600 bg-zinc-100 border border-zinc-300 px-1.5 py-0.5 rounded shadow-sm">{pedido.totalItens} vol.</span>
                            <span className="text-[10px] font-extrabold text-zinc-700 font-mono">{getPedidoPeso(pedido).toLocaleString('pt-BR')} kg</span>
                          </div>
                          {pedido.dataEmissao && (
                            <span className="text-[10px] font-bold text-zinc-500 font-mono shrink-0">
                              {new Date(pedido.dataEmissao).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                            </span>
                          )}
                        </div>
                        {/* Linha 4: Cidade */}
                        {pedido.cliente?.cidade && (
                          <div className="mt-1 flex justify-end">
                            <span className="text-[11px] font-extrabold text-zinc-800 bg-white/50 border border-zinc-200/50 px-1.5 py-0.5 rounded shadow-sm truncate max-w-[200px] text-right">{pedido.cliente.cidade}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>

            {/* COLUNA 2: CARREGAMENTO (DROP ZONE) */}
            <div 
              style={{ width: colWidth }}
              className="flex flex-col bg-white border border-dashed border-zinc-400 rounded-xl overflow-hidden shadow-md shrink-0 relative transition-all"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id) setSelectedIds(prev => { const n = new Set(prev); n.add(id); return n; });
              }}
            >
              <div className="p-4 border-b border-zinc-200 bg-zinc-50/80">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider block mb-2">Selecione o Veículo:</label>
                <Select value={selectedVehicle} onValueChange={(val) => setSelectedVehicle(val || "")}>
                  <SelectTrigger className="w-full bg-white border border-zinc-300 shadow-sm font-bold text-zinc-800">
                    <SelectValue placeholder="-- Selecione o Caminhão --">
                      {selectedVehicle ? (() => {
                        const v = vehicles.find(x => x.id === selectedVehicle);
                        return v ? `${v.descricao} ${v.capacidadeKg ? `(${Number(v.capacidadeKg)} kg)` : ""}` : undefined;
                      })() : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    {vehicles.map(v => (
                      <SelectItem key={v.id} value={v.id}>{v.descricao} {v.capacidadeKg ? `(${Number(v.capacidadeKg)} kg)` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <ScrollArea className="flex-1 min-h-0 p-3">
                <div className="space-y-2 pb-4">
                  {selectedIds.size === 0 && (
                    <div className="text-center py-12 text-zinc-400 border-2 border-dashed border-zinc-100 rounded-xl m-2">
                      <Package className="w-8 h-8 mx-auto mb-2 opacity-20" />
                      Arraste os pedidos para cá.
                    </div>
                  )}
                  {selectedReadyOrders.map(pedido => (
                    <div
                      key={pedido.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", pedido.id)}
                      onClick={() => toggleSelection(pedido.id)}
                      className="px-2.5 py-2 border-2 border-primary bg-primary/10 rounded-lg transition-all duration-150 cursor-grab shadow-sm hover:shadow-md"
                    >
                      {/* Linha 1: Nº pedido + Peso */}
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-zinc-900 text-[12px] tracking-tight">#{pedido.erpId}</span>
                        <span className="text-[10px] font-extrabold text-primary font-mono shrink-0">{getPedidoPeso(pedido).toLocaleString('pt-BR')} kg</span>
                      </div>
                      {/* Linha 2: Nome cliente */}
                      <div className="mt-0.5">
                        <span className="text-[11px] font-bold text-zinc-900 block truncate">{pedido.cliente?.nome || pedido.clienteNome || "—"}</span>
                      </div>
                      {/* Linha 3: Vol e Cidade */}
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-[10px] font-extrabold text-primary bg-primary/20 border border-primary/30 px-1.5 py-0.5 rounded shadow-sm">{pedido.totalItens} vol.</span>
                        {pedido.cliente?.cidade && (
                          <span className="text-[11px] font-extrabold text-zinc-800 bg-white/50 border border-zinc-200/50 px-1.5 py-0.5 rounded shadow-sm truncate max-w-[120px] text-right">{pedido.cliente.cidade}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* RESUMO E AÇÕES */}
              <div className="p-3 border-t bg-zinc-50 space-y-2.5 shrink-0">
                {/* Totais sempre visíveis */}
                {selectedIds.size > 0 && (
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-white border border-zinc-200 rounded-lg px-2 py-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Pedidos</p>
                      <p className="font-extrabold text-zinc-900 text-base leading-none mt-0.5">{selectedIds.size}</p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-lg px-2 py-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Volumes</p>
                      <p className="font-extrabold text-zinc-900 text-base leading-none mt-0.5">
                        {ordersList.filter(o => selectedIds.has(o.id)).reduce((acc, p) => acc + p.totalItens, 0)}
                      </p>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-lg px-2 py-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Peso</p>
                      <p className="font-extrabold text-zinc-900 text-base leading-none mt-0.5">
                        {ordersList.filter(o => selectedIds.has(o.id)).reduce((acc, p) => acc + getPedidoPeso(p), 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} <span className="text-[9px] font-semibold text-zinc-500">kg</span>
                      </p>
                    </div>
                  </div>
                )}
                {/* Cubagem 3D em tempo real */}
                {prePackingResult && (
                  <div className="bg-white border border-zinc-200 p-2 rounded-xl space-y-1.5 text-xs shadow-sm">
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-zinc-800 tracking-tight flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse inline-block"></span>
                        Ocupação 3D
                      </p>
                      {prePackingResult.isFullyPacked ? (
                        <span className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-md font-semibold text-[10px] border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Cabe Tudo
                        </span>
                      ) : (
                        <span className="bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded-md font-semibold text-[10px] border border-rose-200 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-500" /> Não Cabe
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="flex justify-between text-zinc-500 text-[10px] mb-0.5">
                        <span>Volume no Baú</span>
                        <span className="font-bold text-zinc-800">{prePackingResult.occupancy.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden">
                        <div className={`h-full transition-all duration-300 ${prePackingResult.isFullyPacked ? (prePackingResult.occupancy > 85 ? "bg-primary/60" : "bg-emerald-500") : "bg-rose-500"}`} style={{ width: `${Math.min(prePackingResult.occupancy, 100)}%` }} />
                      </div>
                    </div>
                    {prePackingResult.weightCapacity > 0 && (
                      <div>
                        <div className="flex justify-between text-zinc-500 text-[10px] mb-0.5">
                          <span>Peso</span>
                          <span className={`font-bold ${prePackingResult.weightLimitExceeded ? "text-rose-600" : "text-zinc-800"}`}>
                            {prePackingResult.totalWeightPacked.toLocaleString('pt-BR')} / {prePackingResult.weightCapacity.toLocaleString('pt-BR')} kg
                          </span>
                        </div>
                        <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden">
                          <div className={`h-full transition-all duration-300 ${prePackingResult.weightLimitExceeded ? "bg-rose-500" : "bg-zinc-800"}`} style={{ width: `${Math.min((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100, 100)}%` }} />
                        </div>
                      </div>
                    )}
                    {!prePackingResult.isFullyPacked && (
                      <div className="bg-rose-50/50 border border-rose-100 p-1 rounded-lg text-rose-800 text-[10px] flex items-center gap-1 font-medium">
                        <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" /> {prePackingResult.unfitCount} vol. não cabem!
                      </div>
                    )}
                  </div>
                )}
                {/* Botões de Ação */}
                <div className="space-y-1.5">
                  <Button className="w-full bg-blue-600 text-white hover:bg-blue-700 text-xs h-8 font-semibold" disabled={!selectedVehicle} onClick={() => setIaModalOpen(true)}>
                    <BrainCircuit className="w-3.5 h-3.5 mr-1.5" /> Roteirização Automática
                  </Button>
                  <Button className="w-full bg-primary text-white hover:bg-primary/90 text-xs h-8 font-semibold disabled:opacity-50" disabled={selectedIds.size === 0 || !selectedVehicle} onClick={handleProceedToStep2}>
                    <RouteIcon className="w-3.5 h-3.5 mr-1.5" /> {initialCarregamentoId ? `Atualizar Rota` : `Prosseguir para Cubagem`}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* DRAG HANDLE DE RESIZE */}
        <div
          onMouseDown={handleResizeStart}
          className="w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-primary/40 active:bg-primary/60 transition-colors duration-150 relative z-20 group"
          title="Arraste para redimensionar"
        >
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-zinc-200 group-hover:bg-primary/80 group-active:bg-primary transition-colors" />
        </div>

        {/* PAINEL DIREITO: MAPA */}
        <div className="flex-1 bg-transparent relative z-0 flex flex-col">
          {selectedIds.size > 0 && totalDistance > 0 && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-lg border border-zinc-200/50 flex items-center gap-6 min-w-max">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase font-bold text-zinc-500">Total Percorrido</span>
                <span className="font-bold text-primary text-base leading-none">{(distanceInfo.totalWithReturn / 1000).toFixed(2)} <span className="text-[10px]">km</span></span>
              </div>
            </div>
          )}
          <RouteMap 
            clients={allMapClients}
            selectedClientIds={activeRouteClientIds}
            onRouteCalculated={handleRouteCalculated}
          />
        </div>

        </>
      ) : (
        <>
          {/* PASSO 2 ESQUERDA: Accordions de Produtos por Cliente */}

          <div className="w-1/2 flex flex-col border-r bg-transparent h-full z-10">
            <div className="p-4 border-b flex justify-between items-center bg-zinc-50 shrink-0">
              <div>
                <h1 className="text-lg font-bold text-zinc-900">2. Planejamento de Produtos</h1>
                <p className="text-xs text-zinc-500">Valide os produtos a serem carregados</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setStep(1)} className="text-xs">
                <ArrowLeft className="mr-1.5 size-3.5" /> Voltar ao Mapa
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4 bg-transparent">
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
                      <div className="absolute top-0 left-0 w-1 h-full bg-primary"></div>
                      
                      <button
                        className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-50 transition-colors text-left"
                        onClick={() => toggleClient(client.id)}
                      >
                        <div className="flex items-center gap-3">
                          <span className="bg-primary/20 text-primary text-[10px] px-2 py-0.5 rounded-full font-bold">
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
                                      <span className="font-bold text-primary">Qtd: {item.quantidade}</span>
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
          <div className="w-1/2 flex flex-col p-6 overflow-y-auto bg-transparent h-full justify-between">
            <div className="space-y-5 flex-1 min-h-0 flex flex-col">
              {!packingResult ? (
                <div className="flex flex-col items-center justify-center flex-1 border border-dashed border-zinc-300 rounded-xl bg-transparent p-6 text-center space-y-4">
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
                      className="w-full bg-primary hover:bg-primary text-white font-semibold relative overflow-hidden transition-all duration-300"
                      onClick={handleGenerateVisualization}
                      disabled={isCalculating}
                      style={{ backgroundColor: isCalculating ? '#fed7aa' : '#f97316' }}
                    >
                      {isCalculating && (
                        <div 
                          className="absolute left-0 top-0 h-full bg-primary transition-all duration-300" 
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

                  {/* Botão Gerar Pedido de Saldo - aparece automaticamente quando há itens fora */}
                  {packingResult.unfit.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">💰</span>
                        <div>
                          <p className="font-bold text-amber-900 text-xs">{packingResult.unfit.length} volumes não couberam no bau</p>
                          <p className="text-[10px] text-amber-700">Gere um pedido de saldo para roteirizá-los no próximo carregamento.</p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="bg-amber-500 hover:bg-amber-600 text-white text-xs h-8 font-bold shrink-0 shadow-sm"
                        onClick={handleGerarSaldo}
                        disabled={isGerandoSaldo}
                      >
                        {isGerandoSaldo ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Gerando...</> : "Gerar Pedido de Saldo"}
                      </Button>
                    </div>
                  )}

                  {/* 3D Viewer Panel Link */}
                  <div className="bg-primary/10 border border-orange-100 p-4 rounded-xl flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-xl shrink-0">
                        📦
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-zinc-900">Visualização 3D Gerada</h4>
                        <p className="text-[10px] text-primary">
                          {packingResult.packed.length} volumes empilhados | Ocupação: {packingResult.occupancy.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white border-primary/20 text-primary hover:bg-primary/20 text-xs"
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
                className="bg-primary hover:bg-primary/90 text-white font-semibold"
                onClick={handleSave}
                disabled={isSaving}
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
                    <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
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
                  className="bg-primary hover:bg-primary/90 text-white gap-2 font-medium"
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

