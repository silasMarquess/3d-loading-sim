import React from "react";
import { getPedidoCompleto } from "@/lib/actions/pedidos";
import { getEmpresaPerfil } from "@/lib/actions/empresa";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, Package, User, MapPin, Ruler, Scale, Calendar, AlertTriangle, CheckCircle2 } from "lucide-react";

function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default async function PedidoDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const [pedido, empresa] = await Promise.all([
    getPedidoCompleto(id),
    getEmpresaPerfil()
  ]);

  if (!pedido) {
    notFound();
  }

  let distanceKm: number | null = null;
  if (empresa?.lat && empresa?.lng && pedido.cliente?.lat && pedido.cliente?.lng) {
    distanceKm = calculateHaversineDistance(
      Number(empresa.lat),
      Number(empresa.lng),
      Number(pedido.cliente.lat),
      Number(pedido.cliente.lng)
    );
  }

  const isReady = pedido.status === "pronto" || pedido.status === "em_rota" || pedido.status === "concluido";

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50/50 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Cabeçalho */}
        <div className="flex items-center justify-between bg-white p-6 rounded-2xl shadow-sm border border-zinc-200">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Link href="/carregamentos/novo">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-zinc-900 shrink-0">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                Pedido #{pedido.erpId}
              </h1>
              {isReady ? (
                <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 text-xs font-semibold px-2 py-1 rounded-md">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Pronto
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-700 text-xs font-semibold px-2 py-1 rounded-md">
                  <AlertTriangle className="w-3.5 h-3.5" /> Pendente / Erro
                </span>
              )}
            </div>
            {pedido.dataEmissao && (
              <p className="text-sm text-zinc-500 flex items-center gap-1.5 ml-11">
                <Calendar className="w-4 h-4" />
                Emissão: {new Intl.DateTimeFormat('pt-BR').format(new Date(pedido.dataEmissao))}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card do Cliente */}
          <div className="md:col-span-1 bg-white p-5 rounded-2xl shadow-sm border border-zinc-200 space-y-4">
            <div className="flex items-center gap-2 text-zinc-900 font-semibold border-b border-zinc-100 pb-3">
              <User className="w-5 h-5 text-orange-500" />
              <h3>Cliente Destino</h3>
            </div>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm font-bold text-zinc-800">{pedido.cliente?.nome || pedido.clienteNome}</p>
                <p className="text-xs text-zinc-500 font-mono">ERP ID: {pedido.cliente?.codigoErp || pedido.clienteErpId}</p>
              </div>

              {distanceKm !== null && (
                <div className="flex items-center gap-2 bg-orange-50 p-2.5 rounded-lg border border-orange-100 text-orange-800 text-sm">
                  <MapPin className="w-4 h-4 shrink-0 text-orange-500" />
                  <span>
                    Distância da base: <strong>{distanceKm.toFixed(1)} km</strong> (linha reta)
                  </span>
                </div>
              )}

              {!pedido.cliente && (
                <div className="bg-rose-50 text-rose-700 p-3 rounded-lg text-xs font-medium border border-rose-100 flex gap-2 items-start">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <p>Cliente não encontrado no catálogo. Resolva os erros na Mesa de Operações.</p>
                </div>
              )}
            </div>

            {pedido.cliente && (
              <div className="pt-2">
                <Link href={`/cadastros/clientes/${pedido.cliente.id}`}>
                  <Button variant="outline" className="w-full text-sm font-semibold border-zinc-200">
                    Ver Cadastro do Cliente
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Itens do Pedido */}
          <div className="md:col-span-2 bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-zinc-100 flex items-center gap-2 text-zinc-900 font-semibold bg-zinc-50/50">
              <Package className="w-5 h-5 text-orange-500" />
              <h3>Itens e Volumes ({pedido.itens.length})</h3>
            </div>
            
            <div className="divide-y divide-zinc-100">
              {pedido.itens.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 text-sm">Nenhum item encontrado neste pedido.</div>
              ) : (
                pedido.itens.map((item, idx) => {
                  const hasDimensions = item.produto?.comprimentoUtil && item.produto?.larguraUtil && item.produto?.alturaUtil;
                  const volumeUnitario = hasDimensions 
                    ? (Number(item.produto!.comprimentoUtil) * Number(item.produto!.larguraUtil) * Number(item.produto!.alturaUtil)) / 1000000 
                    : 0;
                  const volumeTotal = volumeUnitario * item.quantidade;
                  
                  return (
                    <div key={item.id} className="p-4 hover:bg-zinc-50 transition-colors">
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="bg-zinc-100 text-zinc-600 text-[10px] font-bold px-1.5 py-0.5 rounded">#{idx + 1}</span>
                            <span className="font-semibold text-zinc-900 text-sm">{item.produto?.descricao || item.produtoErpDescricao}</span>
                          </div>
                          <p className="text-xs text-zinc-500 font-mono pl-7">REF: {item.produto?.sku || item.produtoErpCodigo}</p>
                          
                          {!item.produto && (
                            <div className="pl-7 mt-1 text-[10px] text-rose-600 font-semibold flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> Produto não vinculado
                            </div>
                          )}
                        </div>
                        
                        <div className="text-right">
                          <span className="bg-orange-100 text-orange-800 text-xs font-bold px-2.5 py-1 rounded-lg border border-orange-200">
                            {item.quantidade} un
                          </span>
                        </div>
                      </div>

                      {item.produto && (
                        <div className="mt-3 pl-7 flex flex-wrap gap-3">
                          {hasDimensions && (
                            <div className="flex items-center gap-1 text-[11px] text-zinc-500 bg-white border px-2 py-1 rounded-md">
                              <Ruler className="w-3 h-3 text-zinc-400" />
                              <span>{Number(item.produto!.comprimentoUtil)}x{Number(item.produto!.larguraUtil)}x{Number(item.produto!.alturaUtil)} cm</span>
                              <span className="mx-1 text-zinc-300">•</span>
                              <span className="font-semibold text-zinc-700">{volumeTotal.toFixed(3)} m³ total</span>
                            </div>
                          )}
                          {item.produto.pesoKg && (
                            <div className="flex items-center gap-1 text-[11px] text-zinc-500 bg-white border px-2 py-1 rounded-md">
                              <Scale className="w-3 h-3 text-zinc-400" />
                              <span>{Number(item.produto.pesoKg)} kg/un</span>
                              <span className="mx-1 text-zinc-300">•</span>
                              <span className="font-semibold text-zinc-700">{(Number(item.produto.pesoKg) * item.quantidade).toFixed(1)} kg total</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
