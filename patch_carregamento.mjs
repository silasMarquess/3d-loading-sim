import fs from 'fs';

let content = fs.readFileSync('components/workspace/CarregamentoEditor.tsx', 'utf8');

// 1. Add Haversine Helper and icons
content = content.replace(
  'import { Plus, Trash, ArrowLeft, ArrowRight, Save, Box, ChevronDown, ChevronUp, Package, Loader2, CheckCircle2, AlertTriangle, Route as RouteIcon, User, HelpCircle, AlertCircle, Eye } from "lucide-react";',
  'import { Plus, Trash, ArrowLeft, ArrowRight, Save, Box, ChevronDown, ChevronUp, Package, Loader2, CheckCircle2, AlertTriangle, Route as RouteIcon, User, HelpCircle, AlertCircle, Eye, PanelLeftClose, PanelLeftOpen } from "lucide-react";'
);

content = content.replace(
  'export function CarregamentoEditor({ initialCarregamentoId }: { initialCarregamentoId?: string }) {',
  `const getHaversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (x: number) => x * Math.PI / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export function CarregamentoEditor({ initialCarregamentoId }: { initialCarregamentoId?: string }) {`
);

// 2. Add state variables
content = content.replace(
  'const [statusFilter, setStatusFilter] = useState<"todos" | "prontos" | "incompletos">("todos");',
  `const [statusFilter, setStatusFilter] = useState<"todos" | "prontos" | "incompletos">("todos");
  const [sortOption, setSortOption] = useState<"erpId" | "dataDesc" | "dataAsc" | "clienteAsc" | "clienteDesc">("erpId");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);`
);

// 3. Update sortedFilteredOrders
content = content.replace(
  `// Ordena os pedidos filtrados para que os selecionados fiquem sempre no topo, garantindo que não sumam da tela ao paginar/limitar
  const sortedFilteredOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      const aSel = selectedIds.has(a.id) ? 1 : 0;
      const bSel = selectedIds.has(b.id) ? 1 : 0;
      return bSel - aSel;
    });
  }, [filteredOrders, selectedIds]);`,
  `// Ordena os pedidos filtrados para que os selecionados fiquem sempre no topo, garantindo que não sumam da tela ao paginar/limitar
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
  }, [filteredOrders, selectedIds, sortOption]);`
);

// 4. Add Distance info calculation
content = content.replace(
  `// Pre-cálculo de Cubagem 3D em tempo real
  const prePackingResult = useMemo(() => {`,
  `// Cálculo de Distância de Retorno e Estimativa de Combustível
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
  const prePackingResult = useMemo(() => {`
);

// 5. Left sidebar toggle and Filters UI
content = content.replace(
  `<div className="w-[580px] shrink-0 flex flex-col border-r bg-white h-full shadow-sm z-10">
          <div className="p-3 border-b space-y-2 shrink-0 bg-white">`,
  `<div className={\`\${isSidebarOpen ? 'w-[580px]' : 'w-0'} transition-all duration-300 ease-in-out shrink-0 flex flex-col border-r bg-white h-full shadow-sm z-10 overflow-hidden relative\`}>
            <div className="w-[580px] h-full flex flex-col">
              <div className="p-3 border-b space-y-2 shrink-0 bg-white">`
);

content = content.replace(
  `                <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[11px] gap-0.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("todos")}
                    className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "todos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
                  >
                    Todos ({counts.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("prontos")}
                    className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "prontos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
                  >
                    Prontos ({counts.prontos})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter("incompletos")}
                    className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "incompletos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
                  >
                    Erros ({counts.incompletos})
                  </button>
                </div>
              </div>`,
  `                <div className="flex justify-between items-center mt-2">
                  <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[11px] gap-0.5 w-[220px]">
                    <button
                      type="button"
                      onClick={() => setStatusFilter("todos")}
                      className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "todos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
                    >
                      Todos ({counts.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("prontos")}
                      className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "prontos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
                    >
                      Prontos ({counts.prontos})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter("incompletos")}
                      className={\`flex-1 py-1 rounded-md font-medium text-center transition-all \${statusFilter === "incompletos" ? "bg-white text-zinc-900 shadow-xs border border-zinc-200/50" : "text-zinc-500 hover:text-zinc-900"}\`}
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
              </div>`
);

// 6. Pre-packing compact UI & Remove old Resumo do Percurso Ativo
content = content.replace(
  `              {selectedIds.size > 0 && totalDistance > 0 && (
                <div className="bg-orange-50/50 border border-orange-100 p-3 rounded-xl space-y-1 text-xs">
                  <p className="font-semibold text-orange-800 font-bold tracking-tight">Resumo do Percurso Ativo</p>
                  <p className="text-zinc-600">Distância Total: <strong>{(totalDistance / 1000).toFixed(2)} km</strong></p>
                  <p className="text-zinc-600">Destinos: <strong>{selectedClients.length} paradas (incluindo Depósito)</strong></p>
                </div>
              )}

              {prePackingResult && (
                <div className="bg-zinc-50 border border-zinc-200 p-3.5 rounded-xl space-y-3 text-xs shadow-xs">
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

                  {/* ESPAÇO / VOLUMETRIA (M³) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-zinc-500 text-[11px]">
                      <span>Ocupação de Espaço (Baú)</span>
                      <span className="font-medium text-zinc-800">
                        {prePackingResult.occupancy.toFixed(1)}% ({((prePackingResult.totalVolumePacked) / 1000000).toFixed(2)}m³ / {((prePackingResult.vehicleVolume) / 1000000).toFixed(2)}m³)
                      </span>
                    </div>
                    <div className="w-full bg-zinc-200 h-2 rounded-full overflow-hidden flex">
                      <div 
                        className={\`h-full transition-all duration-300 \${
                          prePackingResult.isFullyPacked 
                            ? (prePackingResult.occupancy > 85 ? "bg-orange-500" : "bg-emerald-500") 
                            : "bg-rose-500"
                        }\`}
                        style={{ width: \`\${Math.min(prePackingResult.occupancy, 100)}%\` }}
                      />
                    </div>
                  </div>

                  {/* PESO (KG) */}
                  {prePackingResult.weightCapacity > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-500 text-[11px]">
                        <span>Capacidade de Peso</span>
                        <span className={\`font-medium \${prePackingResult.weightLimitExceeded ? "text-rose-600 font-bold" : "text-zinc-800"}\`}>
                          {prePackingResult.totalWeightPacked.toLocaleString('pt-BR')} kg / {prePackingResult.weightCapacity.toLocaleString('pt-BR')} kg ({((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full bg-zinc-200 h-2 rounded-full overflow-hidden flex">
                        <div 
                          className={\`h-full transition-all duration-300 \${prePackingResult.weightLimitExceeded ? "bg-rose-500" : "bg-zinc-800"}\`}
                          style={{ width: \`\${Math.min((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100, 100)}%\` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* ALERTA DE ITENS RESTANTES */}
                  {!prePackingResult.isFullyPacked && (
                    <div className="bg-rose-50/50 border border-rose-100 p-2 rounded-lg text-rose-800 text-[11px] flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      Atenção: {prePackingResult.unfitCount} volumes não cabem e ficarão de fora!
                    </div>
                  )}
                </div>
              )}`,
  `              {prePackingResult && (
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
                        className={\`h-full transition-all duration-300 \${
                          prePackingResult.isFullyPacked 
                            ? (prePackingResult.occupancy > 85 ? "bg-orange-500" : "bg-emerald-500") 
                            : "bg-rose-500"
                        }\`}
                        style={{ width: \`\${Math.min(prePackingResult.occupancy, 100)}%\` }}
                      />
                    </div>
                  </div>
                  {prePackingResult.weightCapacity > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-zinc-500 text-[10px]">
                        <span>Capacidade de Peso</span>
                        <span className={\`font-medium \${prePackingResult.weightLimitExceeded ? "text-rose-600 font-bold" : "text-zinc-800"}\`}>
                          {prePackingResult.totalWeightPacked.toLocaleString('pt-BR')} kg / {prePackingResult.weightCapacity.toLocaleString('pt-BR')} kg ({((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full bg-zinc-200 h-1.5 rounded-full overflow-hidden flex">
                        <div 
                          className={\`h-full transition-all duration-300 \${prePackingResult.weightLimitExceeded ? "bg-rose-500" : "bg-zinc-800"}\`}
                          style={{ width: \`\${Math.min((prePackingResult.totalWeightPacked / prePackingResult.weightCapacity) * 100, 100)}%\` }}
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
              )}`
);

// 7. Order Cards - Replace action block to add city and distance
content = content.replace(
  `                      {/* Ação */}
                      <div className="shrink-0 flex items-center gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100" 
                          onClick={(e) => { e.stopPropagation(); window.open(\`/pedidos/\${pedido.id}\`, '_blank'); }}
                          title="Ver Detalhes do Pedido"
                        >
                          <Eye className="size-4" />
                        </Button>
                        {!isReady && (
                          <span className="text-[10px] text-red-600 font-semibold flex items-center gap-1">
                            <HelpCircle className="size-3" /> Resolver
                          </span>
                        )}
                      </div>`,
  `                      {/* Info Extra e Ação */}
                      <div className="shrink-0 flex flex-col items-end justify-between ml-2">
                        <div className="flex items-center gap-1 mb-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100" 
                            onClick={(e) => { e.stopPropagation(); window.open(\`/pedidos/\${pedido.id}\`, '_blank'); }}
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
                      </div>`
);

// 8. Closing div of left sidebar and Map overlay
content = content.replace(
  `          {/* PASSO 1 DIREITA: Mapa Roteirizador */}
          <div className="flex-1 min-w-0" style={{ display: 'grid', gridTemplateRows: '1fr' }}>
            <RouteMap`,
  `              </div>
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
            <RouteMap`
);

// Clean up any extra closing tags introduced by the map overlay replace
content = content.replace(
  `              </div>
            </div>
          </div>
          {/* PASSO 1 DIREITA: Mapa Roteirizador */}
          <div className="flex-1 min-w-0 relative" style={{ display: 'grid', gridTemplateRows: '1fr' }}>`,
  `          {/* PASSO 1 DIREITA: Mapa Roteirizador */}
          <div className="flex-1 min-w-0 relative" style={{ display: 'grid', gridTemplateRows: '1fr' }}>`
);

// We need to add the missing </div> </div> for the sidebar
content = content.replace(
  `          {/* PASSO 1 DIREITA: Mapa Roteirizador */}`,
  `              </div>
            </div>
          </div>

          {/* PASSO 1 DIREITA: Mapa Roteirizador */}`
);

fs.writeFileSync('components/workspace/CarregamentoEditor.tsx', content);
