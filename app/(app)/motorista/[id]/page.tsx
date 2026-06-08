"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { getCarregamentoById, iniciarRota, concluirParada } from "@/lib/actions/carregamentos";
import { Button } from "@/components/ui/button";
import { MapPin, Package, CheckCircle2, Navigation, Activity, Truck, AlertTriangle } from "lucide-react";
import Link from "next/link";

export default function MotoristaNavigationPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [carregamento, setCarregamento] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function loadData() {
    setLoading(true);
    const data = await getCarregamentoById(id);
    if (!data) {
      router.push("/carregamentos");
      return;
    }
    setCarregamento(data);
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [id, router]);

  const { nextStop, nextStopIndex, itemsForStop, completedStopsCount, totalStopsCount } = useMemo(() => {
    if (!carregamento) return { nextStop: null, nextStopIndex: -1, itemsForStop: [], completedStopsCount: 0, totalStopsCount: 0 };

    const rota = carregamento.rotaJson as any;
    const stops = rota?.stops || [];
    
    // Ignore depot
    const clientStops = stops.filter((s: any) => s.id !== "depot");
    const total = clientStops.length;
    const completed = clientStops.filter((s: any) => s.status === "concluido").length;

    let foundStop = null;
    let foundIndex = -1;

    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (s.id !== "depot" && s.status !== "concluido") {
        foundStop = s;
        foundIndex = i;
        break;
      }
    }

    let items: any[] = [];
    if (foundStop) {
      items = carregamento.items.filter((item: any) => item.cliente.id === foundStop.id);
    }

    return {
      nextStop: foundStop,
      nextStopIndex: foundIndex,
      itemsForStop: items,
      completedStopsCount: completed,
      totalStopsCount: total
    };
  }, [carregamento]);

  const handleStartRoute = async () => {
    setActionLoading(true);
    const res = await iniciarRota(id);
    if (res.success) {
      await loadData();
    } else {
      alert("Erro ao iniciar rota.");
    }
    setActionLoading(false);
  };

  const handleConfirmStop = async () => {
    if (nextStopIndex === -1) return;
    setActionLoading(true);
    const res = await concluirParada(id, nextStopIndex);
    if (res.success) {
      await loadData();
    } else {
      alert("Erro ao concluir parada.");
    }
    setActionLoading(false);
  };

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-zinc-900 text-white">
        <Activity className="h-10 w-10 animate-spin text-orange-500" />
      </div>
    );
  }

  if (!carregamento) return null;

  // TELA 1: PLANEJAMENTO (Aguardando Início)
  if (carregamento.status === "planejamento") {
    return (
      <div className="flex flex-col h-screen bg-zinc-900 text-white">
        <div className="p-6 pt-12 flex-1 flex flex-col items-center justify-center text-center space-y-6">
          <div className="w-24 h-24 bg-zinc-800 rounded-full flex items-center justify-center mb-4">
            <Truck className="w-12 h-12 text-zinc-400" />
          </div>
          <h1 className="text-3xl font-bold">Pronto para iniciar?</h1>
          <p className="text-zinc-400 text-lg">
            Veículo: <strong>{carregamento.veiculo?.descricao || "N/A"}</strong><br />
            Paradas: <strong>{totalStopsCount} clientes</strong>
          </p>
          <div className="w-full max-w-sm mt-8">
            <Button 
              onClick={handleStartRoute} 
              disabled={actionLoading}
              className="w-full py-8 text-xl font-bold bg-orange-500 hover:bg-orange-600 rounded-2xl shadow-lg shadow-orange-500/20 text-white"
            >
              {actionLoading ? <Activity className="animate-spin w-8 h-8" /> : "INICIAR ROTA"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // TELA 2: ROTA CONCLUÍDA
  if (carregamento.status === "concluido" || !nextStop) {
    return (
      <div className="flex flex-col h-screen bg-emerald-900 text-white">
        <div className="p-6 pt-12 flex-1 flex flex-col items-center justify-center text-center space-y-6">
          <div className="w-24 h-24 bg-emerald-800 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-16 h-16 text-emerald-400" />
          </div>
          <h1 className="text-4xl font-bold">Rota Finalizada!</h1>
          <p className="text-emerald-200 text-lg">
            Excelente trabalho! Você concluiu todas as {totalStopsCount} entregas.
          </p>
          <Link href="/carregamentos">
            <Button className="mt-8 bg-emerald-800 hover:bg-emerald-700 text-white py-6 px-8 rounded-xl text-lg font-bold">
              Voltar ao Início
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // TELA 3: EM ROTA (Mostrando o próximo cliente)
  const totalVolumeToUnload = itemsForStop.reduce((acc: number, curr: any) => acc + curr.quantidade, 0);

  return (
    <div className="flex flex-col h-screen bg-zinc-50 overflow-hidden">
      {/* Header Fixo */}
      <div className="bg-zinc-900 text-white p-5 shrink-0 flex items-center justify-between shadow-md relative z-10">
        <div className="flex items-center gap-3">
          <div className="bg-orange-500 text-white font-bold px-3 py-1.5 rounded-lg text-sm">
            {completedStopsCount + 1} / {totalStopsCount}
          </div>
          <div>
            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Próximo Destino</p>
            <p className="font-semibold text-sm truncate max-w-[200px]">{nextStop.nome}</p>
          </div>
        </div>
        <Navigation className="w-6 h-6 text-orange-500" />
      </div>

      {/* Main Content (Scrollable) */}
      <div className="flex-1 overflow-y-auto p-4 pb-32">
        <div className="bg-white border rounded-3xl shadow-sm p-6 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
              <MapPin className="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-zinc-900 leading-tight">{nextStop.nome}</h2>
              <p className="text-zinc-500 text-sm mt-1">Siga para este destino e realize a descarga.</p>
            </div>
          </div>

          <div className="bg-zinc-50 rounded-2xl p-4 border border-zinc-100">
            <h3 className="font-bold text-zinc-900 flex items-center gap-2 mb-3">
              <Package className="w-5 h-5 text-orange-500" />
              O que descarregar ({totalVolumeToUnload} vols)
            </h3>
            
            <div className="space-y-3">
              {itemsForStop.length === 0 ? (
                <p className="text-sm text-zinc-500 italic">Nenhum produto listado.</p>
              ) : (
                itemsForStop.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between items-center bg-white p-3 rounded-xl border border-zinc-200 shadow-sm">
                    <div className="pr-3">
                      <p className="font-semibold text-sm text-zinc-900 line-clamp-2">{item.produto?.descricao}</p>
                      {item.produto?.sku && (
                        <p className="text-[10px] font-mono text-zinc-500 mt-0.5">REF: {item.produto.sku}</p>
                      )}
                    </div>
                    <div className="shrink-0 bg-orange-100 text-orange-800 font-black text-lg px-3 py-1 rounded-lg border border-orange-200">
                      {item.quantidade}x
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {itemsForStop.length === 0 && (
             <div className="bg-amber-50 text-amber-800 p-3 rounded-xl flex gap-2 text-sm">
               <AlertTriangle className="w-5 h-5 shrink-0" />
               <p>Não há itens registrados para este cliente. Você pode confirmar a parada mesmo assim.</p>
             </div>
          )}
        </div>
      </div>

      {/* Floating Action Button Bottom */}
      <div className="fixed bottom-0 left-0 w-full p-4 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent">
        <Button 
          onClick={handleConfirmStop} 
          disabled={actionLoading}
          className="w-full py-8 text-lg font-bold bg-zinc-900 hover:bg-black rounded-2xl shadow-xl shadow-zinc-900/20 text-white"
        >
          {actionLoading ? <Activity className="animate-spin w-6 h-6" /> : "CONFIRMAR DESCARGA"}
        </Button>
      </div>
    </div>
  );
}
