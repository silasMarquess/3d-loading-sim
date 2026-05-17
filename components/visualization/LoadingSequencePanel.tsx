"use client";

import React, { useState } from "react";
import { PackedItem, ZONE_CONFIG, Zone } from "@/lib/packing/engine";
import { Package, AlertTriangle } from "lucide-react";

interface LoadingSequencePanelProps {
  packed: PackedItem[];
  unfit: string[];
  vehicleCapacityKg?: number;
}

export function LoadingSequencePanel({ packed, unfit, vehicleCapacityKg }: LoadingSequencePanelProps) {
  const [activeZone, setActiveZone] = useState<Zone | "ALL">("ALL");

  // Agrupa itens por zona na ordem de carregamento: FUNDO → MEIO → PORTA
  const zonesOrder: Zone[] = ["FUNDO", "MEIO", "PORTA"];

  // Consolida itens iguais (mesmo produto e cliente) dentro de cada zona
  interface ConsolidatedItem {
    key: string;
    zone: Zone;
    clientNome: string;
    stopId: number;
    productDescricao: string;
    quantidade: number;
    zoneColor: string;
  }

  const consolidated: ConsolidatedItem[] = [];
  let seq = 0;

  for (const zone of zonesOrder) {
    const zoneItems = packed.filter((p) => p.zone === zone);

    // Agrupa por produto + cliente
    const groupMap = new Map<string, ConsolidatedItem>();
    for (const item of zoneItems) {
      const key = `${item.clientId}__${item.produto.id}`;
      if (groupMap.has(key)) {
        groupMap.get(key)!.quantidade += 1;
      } else {
        seq++;
        groupMap.set(key, {
          key: `${zone}__${key}__${seq}`,
          zone,
          clientNome: item.clientNome,
          stopId: item.stopId,
          productDescricao: item.produto.descricao,
          quantidade: 1,
          zoneColor: item.zoneColor,
        });
      }
    }

    consolidated.push(...groupMap.values());
  }

  const filtered =
    activeZone === "ALL"
      ? consolidated
      : consolidated.filter((i) => i.zone === activeZone);

  const totalWeight = packed.reduce(
    (acc, p) => acc + Number(p.produto.pesoKg || 0),
    0
  );

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-900 rounded-xl border overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b bg-zinc-50 dark:bg-zinc-800/60">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Package className="size-4 text-orange-500" />
            Roteiro de Carregamento
          </h3>
          <span className="text-xs text-zinc-500">
            {packed.length} un · {totalWeight.toFixed(0)} kg
            {vehicleCapacityKg ? ` / ${vehicleCapacityKg} kg` : ""}
          </span>
        </div>

        {/* Filtros por zona */}
        <div className="flex gap-1 mt-2">
          <button
            className={`px-2 py-0.5 text-xs rounded-full border transition-colors ${
              activeZone === "ALL"
                ? "bg-zinc-800 text-white border-zinc-800"
                : "text-zinc-500 border-zinc-300 hover:border-zinc-400"
            }`}
            onClick={() => setActiveZone("ALL")}
          >
            Todos
          </button>
          {zonesOrder.map((z) => (
            <button
              key={z}
              className={`px-2 py-0.5 text-xs rounded-full border transition-colors`}
              style={
                activeZone === z
                  ? { backgroundColor: ZONE_CONFIG[z].color, color: "#fff", borderColor: ZONE_CONFIG[z].color }
                  : { color: "#6b7280", borderColor: "#d1d5db" }
              }
              onClick={() => setActiveZone(z)}
            >
              {z}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto">
        {packed.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 text-zinc-400">
            <Package className="size-8 mb-2 opacity-40" />
            <p className="text-sm">Adicione produtos para gerar o roteiro de carregamento.</p>
          </div>
        ) : (
          <div>
            {zonesOrder
              .filter((z) => activeZone === "ALL" || activeZone === z)
              .map((zone) => {
                const zoneItems = filtered.filter((i) => i.zone === zone);
                if (zoneItems.length === 0) return null;
                let seqNum = 0;
                // Recalculate seq for display
                const allZoneItems = consolidated.filter(i => i.zone === zone);
                const startSeq = consolidated.filter(i => zonesOrder.indexOf(i.zone) < zonesOrder.indexOf(zone)).length;

                return (
                  <div key={zone}>
                    {/* Cabeçalho da zona */}
                    <div
                      className="sticky top-0 z-10 px-4 py-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: ZONE_CONFIG[zone].color + "22",
                        borderBottom: `2px solid ${ZONE_CONFIG[zone].color}`,
                      }}
                    >
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: ZONE_CONFIG[zone].color }}
                      />
                      <span style={{ color: ZONE_CONFIG[zone].color }}>
                        {zone === "FUNDO" ? "Fundo — Carregar Primeiro" : zone === "PORTA" ? "Porta — Carregar por Último" : "Meio"}
                      </span>
                      <span className="ml-auto font-normal text-zinc-400">
                        {allZoneItems.length} itens
                      </span>
                    </div>

                    {/* Itens */}
                    {zoneItems.map((item, idx) => (
                      <div
                        key={item.key}
                        className="flex items-center gap-3 px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <div
                          className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white"
                          style={{ backgroundColor: ZONE_CONFIG[zone].color }}
                        >
                          {startSeq + idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">
                            {item.productDescricao}
                          </div>
                          <div className="text-xs text-zinc-500 flex items-center gap-1">
                            <span>Parada {item.stopId}</span>
                            <span>·</span>
                            <span className="truncate">{item.clientNome}</span>
                          </div>
                        </div>
                        <div className="flex-shrink-0 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          ×{item.quantidade}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
          </div>
        )}

        {/* Itens que não couberam */}
        {unfit.length > 0 && (
          <div className="px-4 py-3 border-t bg-red-50 dark:bg-red-900/20">
            <div className="flex items-center gap-2 text-red-600 text-xs font-semibold mb-1">
              <AlertTriangle className="size-3" />
              {unfit.length} item(s) não couberam no baú
            </div>
            <p className="text-xs text-red-500">
              Verifique as dimensões do veículo ou reduza a quantidade de itens.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
