"use client";

import { useEffect, useState } from "react";
import { getCarregamentos, deleteCarregamento } from "@/lib/actions/carregamentos";
import { Plus, Package, Truck, Calendar, Map as MapIcon, ArrowRight, Activity, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

function formatDistance(meters: number) {
  if (meters > 1000) {
    return (meters / 1000).toFixed(1) + " km";
  }
  return Math.round(meters) + " m";
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

const statusMap: Record<string, { label: string; bg: string; text: string }> = {
  planejamento: { label: "Em Planejamento", bg: "bg-amber-100", text: "text-amber-800" },
  em_rota: { label: "Em Rota", bg: "bg-blue-100", text: "text-blue-800" },
  concluido: { label: "Concluído", bg: "bg-emerald-100", text: "text-emerald-800" },
  cancelado: { label: "Cancelado", bg: "bg-zinc-100", text: "text-zinc-800" },
};

export default function CarregamentosPage() {
  const [carregamentos, setCarregamentos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function load() {
      const data = await getCarregamentos();
      setCarregamentos(data);
      setLoading(false);
    }
    load();
  }, []);

  const handleDelete = async (id: string) => {
    if (confirm("Tem certeza que deseja excluir este carregamento? Esta ação não pode ser desfeita e os pedidos vinculados retornarão para a mesa de operações.")) {
      const res = await deleteCarregamento(id);
      if (res.success) {
        setCarregamentos(prev => prev.filter(c => c.id !== id));
      } else {
        alert("error" in res ? res.error : "Falha ao excluir o carregamento.");
      }
    }
  };

  const filtered = carregamentos.filter(c => {
    if (!search) return true;
    const term = search.toLowerCase();
    const rota = c.rotaJson as any;
    if (rota && rota.stops) {
      return rota.stops.some((s: any) => s.nome.toLowerCase().includes(term));
    }
    return false;
  });

  return (
    <div className="flex h-full w-full flex-col bg-zinc-50/50">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white px-6">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-zinc-900 flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            Carregamentos
          </h1>
        </div>
        <div>
          <Link href="/carregamentos/novo">
            <Button className="bg-primary hover:bg-primary/90 text-white font-medium shadow-sm flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Novo Carregamento
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <Input 
                placeholder="Pesquisar por cliente na rota..." 
                className="pl-9 bg-white border-zinc-200"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <Activity className="h-8 w-8 animate-spin text-primary/50" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center bg-white border rounded-2xl border-dashed">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 mb-4">
                <Truck className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-zinc-900 mb-1">Nenhum carregamento encontrado</h3>
              <p className="text-zinc-500 mb-6 max-w-sm">
                Você ainda não possui carregamentos criados ou nenhum correspondeu à sua pesquisa.
              </p>
              <Link href="/carregamentos/novo">
                <Button className="bg-primary hover:bg-primary/90">
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeiro carregamento
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((c) => {
                const statusInfo = statusMap[c.status] || statusMap.planejamento;
                const rota = c.rotaJson as any;
                const stops = rota?.stops || [];
                // Se incluir o depósito (Geralmente index 0), os clientes são os demais
                const clientStops = stops.filter((s: any) => s.id !== "depot");
                const firstClient = clientStops[0]?.nome || "Sem clientes";
                const stopsCount = clientStops.length;
                
                return (
                  <div key={c.id} className="group relative overflow-hidden rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md hover:border-primary/20 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusInfo.bg} ${statusInfo.text}`}>
                          {statusInfo.label}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-zinc-500 flex items-center gap-1.5 font-medium">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDate(c.dataGeracaoRoteiro)}
                          </span>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-full" 
                            onClick={(e) => { 
                              e.preventDefault(); 
                              e.stopPropagation(); 
                              handleDelete(c.id); 
                            }}
                            title="Excluir carregamento"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      
                      <div className="space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
                            <Truck className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs text-zinc-500 font-medium">Veículo</p>
                            <p className="text-sm font-semibold text-zinc-900">{c.veiculo?.descricao || "Não definido"}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">
                            <MapIcon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs text-zinc-500 font-medium">Rota ({stopsCount} entregas)</p>
                            <p className="text-sm font-semibold text-zinc-900 truncate pr-4" title={firstClient}>
                              1º {firstClient} {stopsCount > 1 && `+ ${stopsCount - 1}`}
                            </p>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              Distância: {rota?.distance ? formatDistance(rota.distance) : "--"}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-6 pt-4 border-t flex items-center justify-between">
                      <div className="flex -space-x-2">
                         {/* Avatar placeholders */}
                         <div className="w-6 h-6 rounded-full bg-zinc-200 border-2 border-white"></div>
                         <div className="w-6 h-6 rounded-full bg-zinc-300 border-2 border-white"></div>
                      </div>
                      <Link href={`/carregamentos/${c.id}`}>
                        <Button variant="ghost" size="sm" className="text-primary hover:text-primary/90 hover:bg-transparent font-semibold p-0 h-auto group-hover:underline">
                          Ver detalhes <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
