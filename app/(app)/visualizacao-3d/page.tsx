"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Text, Edges, Html } from "@react-three/drei";
import * as THREE from "three";
import { PackedItem, ZONE_CONFIG, Zone } from "@/lib/packing/engine";
import { Info, MapPin, Package, List, CheckCircle, AlertTriangle } from "lucide-react";

// ─── Constants ───────────────────────────────────────────────────────────────

const CLIENT_COLORS = [
  "#3b82f6", // blue-500
  "#ec4899", // pink-500
  "#8b5cf6", // violet-500
  "#06b6d4", // cyan-500
  "#eab308", // yellow-500
  "#14b8a6", // teal-500
  "#f97316", // orange-500
  "#a855f7", // purple-500
  "#10b981", // emerald-500
];

type ColorMode = "zone" | "client";

// ─── Sub-components ───────────────────────────────────────────────────────────

function TruckFrame({ w, h, d }: { w: number; h: number; d: number }) {
  return (
    <mesh position={[w / 2, h / 2, d / 2]}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color="#94a3b8" transparent opacity={0.04} side={THREE.BackSide} />
      <Edges color="#475569" />
    </mesh>
  );
}

function ZoneFloorMarkers({ vW, vH, vD }: { vW: number; vH: number; vD: number }) {
  const third = vD / 3;

  return (
    <>
      <mesh position={[vW / 2, 0.1, third / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[vW, third]} />
        <meshStandardMaterial color={ZONE_CONFIG.FUNDO.color} transparent opacity={0.15} />
      </mesh>
      <mesh position={[vW / 2, 0.1, third + third / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[vW, third]} />
        <meshStandardMaterial color={ZONE_CONFIG.MEIO.color} transparent opacity={0.15} />
      </mesh>
      <mesh position={[vW / 2, 0.1, third * 2 + third / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[vW, third]} />
        <meshStandardMaterial color={ZONE_CONFIG.PORTA.color} transparent opacity={0.15} />
      </mesh>

      {[third, third * 2].map((zPos, i) => (
        <group key={i}>
          <mesh position={[vW / 2, 0.2, zPos]}>
            <boxGeometry args={[vW, 0.5, 1]} />
            <meshStandardMaterial color="#fff" transparent opacity={0.6} />
          </mesh>
          <mesh position={[0.2, vH / 2, zPos]}>
            <boxGeometry args={[0.5, vH, 1]} />
            <meshStandardMaterial color="#fff" transparent opacity={0.3} />
          </mesh>
          <mesh position={[vW - 0.2, vH / 2, zPos]}>
            <boxGeometry args={[0.5, vH, 1]} />
            <meshStandardMaterial color="#fff" transparent opacity={0.3} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function ZoneLabels({ vW, vH, vD }: { vW: number; vH: number; vD: number }) {
  const third = vD / 3;
  const labelSize = Math.min(vW, vD) * 0.08;

  return (
    <>
      <Text
        position={[vW / 2, vH / 2, -2]}
        fontSize={labelSize}
        color={ZONE_CONFIG.FUNDO.color}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        FUNDO
      </Text>
      <Text
        position={[vW / 2, vH / 2 - labelSize * 0.8, -2]}
        fontSize={labelSize * 0.35}
        color="#94a3b8"
        anchorX="center"
        anchorY="middle"
      >
        Carregar Primeiro
      </Text>

      <Text
        position={[vW / 2, 0.5, third / 2]}
        fontSize={labelSize * 0.6}
        color={ZONE_CONFIG.FUNDO.color}
        anchorX="center"
        anchorY="middle"
        rotation={[-Math.PI / 2, 0, 0]}
        fontWeight="bold"
      >
        FUNDO
      </Text>

      <Text
        position={[vW / 2, 0.5, third + third / 2]}
        fontSize={labelSize * 0.6}
        color={ZONE_CONFIG.MEIO.color}
        anchorX="center"
        anchorY="middle"
        rotation={[-Math.PI / 2, 0, 0]}
        fontWeight="bold"
      >
        MEIO
      </Text>

      <Text
        position={[vW / 2, vH + labelSize * 0.8, vD + 2]}
        fontSize={labelSize}
        color={ZONE_CONFIG.PORTA.color}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        ← PORTA →
      </Text>
      <Text
        position={[vW / 2, vH + labelSize * 0.1, vD + 2]}
        fontSize={labelSize * 0.35}
        color="#94a3b8"
        anchorX="center"
        anchorY="middle"
      >
        Carregar por Último / Descarregar Primeiro
      </Text>

      <Text
        position={[vW / 2, 0.5, third * 2 + third / 2]}
        fontSize={labelSize * 0.6}
        color={ZONE_CONFIG.PORTA.color}
        anchorX="center"
        anchorY="middle"
        rotation={[-Math.PI / 2, 0, 0]}
        fontWeight="bold"
      >
        PORTA
      </Text>

      <Text
        position={[-3, vH / 2, vD / 2]}
        fontSize={labelSize * 0.5}
        color="#64748b"
        anchorX="center"
        anchorY="middle"
        rotation={[0, Math.PI / 2, 0]}
      >
        ← FUNDO ··· MEIO ··· PORTA →
      </Text>
    </>
  );
}

function PackedBox({
  item,
  color,
  isHovered,
  isSelected,
  onPointerOver,
  onPointerOut,
  onClick,
}: {
  item: PackedItem;
  color: string;
  isHovered: boolean;
  isSelected: boolean;
  onPointerOver: () => void;
  onPointerOut: () => void;
  onClick: () => void;
}) {
  const w = Math.max(0.1, item.w - 0.5);
  const h = Math.max(0.1, item.h - 0.5);
  const d = Math.max(0.1, item.d - 0.5);

  const finalColor = isHovered || isSelected ? new THREE.Color(color).lerp(new THREE.Color("white"), 0.3) : color;
  const outlineColor = isSelected ? "#ffffff" : isHovered ? "#9ca3af" : "#000000";

  return (
    <mesh
      position={[item.x + item.w / 2, item.y + item.h / 2, item.z + item.d / 2]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onPointerOver();
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onPointerOut();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={finalColor} roughness={0.3} metalness={0.2} emissive={isSelected ? new THREE.Color(color).multiplyScalar(0.2) : undefined} />
      <Edges color={outlineColor} scale={isSelected ? 1.01 : 1} threshold={15} />
      
      {/* Tooltip in 3D Space if selected */}
      {isSelected && (
        <Html position={[0, h / 2 + 8, 0]} center zIndexRange={[200, 0]} prepend>
          <div style={{
            background: "#18181b",
            border: "2px solid #3f3f46",
            borderRadius: "12px",
            padding: "14px 16px",
            width: "280px",
            boxShadow: "0 20px 60px rgba(0,0,0,0.9)",
            pointerEvents: "none",
            fontFamily: "sans-serif",
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", marginBottom: "10px" }}>
              <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: color, marginTop: "5px", flexShrink: 0 }} />
              <span style={{ color: "#ffffff", fontSize: "15px", fontWeight: 700, lineHeight: "1.3" }}>
                {item.produto.descricao}
              </span>
            </div>
            <div style={{ color: "#a1a1aa", fontSize: "13px", marginBottom: "4px" }}>
              📍 {item.clientNome}
            </div>
            <div style={{ borderTop: "1px solid #3f3f46", marginTop: "10px", paddingTop: "10px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <span style={{ background: "#27272a", color: "#a1a1aa", padding: "2px 8px", borderRadius: "6px", fontSize: "11px" }}>
                Parada {item.stopId}
              </span>
              <span style={{ background: "#27272a", color: "#a1a1aa", padding: "2px 8px", borderRadius: "6px", fontSize: "11px" }}>
                {item.w}×{item.h}×{item.d} cm
              </span>
              <span style={{
                background: item.zone === "FUNDO" ? "#450a0a" : item.zone === "MEIO" ? "#451a03" : "#052e16",
                color: item.zone === "FUNDO" ? "#f87171" : item.zone === "MEIO" ? "#fb923c" : "#4ade80",
                padding: "2px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600,
              }}>
                {item.zone}
              </span>
            </div>
          </div>
        </Html>
      )}
    </mesh>
  );
}

function PortaArrow({ vW, vD }: { vW: number; vD: number }) {
  const arrowLen = Math.min(vD * 0.15, 80);
  return (
    <group position={[vW / 2, -3, vD + arrowLen / 2 + 5]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.5, 1.5, arrowLen, 8]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
      <mesh position={[0, 0, arrowLen / 2 + 3]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[4, 10, 8]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
    </group>
  );
}

// ─── Scene ───────────────────────────────────────────────────────────────────

function Scene({
  vW,
  vH,
  vD,
  packed,
  colorMode,
  clientColors,
  onItemHover,
  onItemClick,
  hoveredItemId,
  selectedItemId,
}: {
  vW: number;
  vH: number;
  vD: number;
  packed: PackedItem[];
  colorMode: ColorMode;
  clientColors: Record<string, string>;
  onItemHover: (item: PackedItem | null) => void;
  onItemClick: (item: PackedItem | null) => void;
  hoveredItemId: string | null;
  selectedItemId: string | null;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const cx = vW / 2,
    cy = vH / 2,
    cz = vD / 2;

  const handlePointerMissed = (e: MouseEvent) => {
    if (e.type === 'click') {
      onItemClick(null);
    }
  };

  return (
    <group onPointerMissed={handlePointerMissed}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[vW * 2, vH * 3, vD * 2]} intensity={0.9} />
      <directionalLight position={[-vW, vH * 2, -vD]} intensity={0.4} />
      <directionalLight position={[vW, vH, vD]} intensity={0.3} />

      <OrbitControls target={[cx, cy, cz]} enablePan maxPolarAngle={Math.PI} onChange={() => invalidate()} />

      <mesh position={[cx, -1, cz]}>
        <boxGeometry args={[vW + 40, 2, vD + 80]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      <TruckFrame w={vW} h={vH} d={vD} />
      <ZoneFloorMarkers vW={vW} vH={vH} vD={vD} />
      <ZoneLabels vW={vW} vH={vH} vD={vD} />
      <PortaArrow vW={vW} vD={vD} />

      {packed.map((item, i) => {
        const color = colorMode === "client" ? clientColors[item.clientId] || "#94a3b8" : item.zoneColor;
        return (
          <PackedBox
            key={`${item.id}-${i}`}
            item={item}
            color={color}
            isHovered={hoveredItemId === item.id}
            isSelected={selectedItemId === item.id}
            onPointerOver={() => onItemHover(item)}
            onPointerOut={() => onItemHover(null)}
            onClick={() => onItemClick(item)}
          />
        );
      })}

      <axesHelper args={[20]} />
    </group>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

interface ViewerData {
  vehicle: { larguraUtil: number; alturaUtil: number; comprimentoUtil: number };
  packed: PackedItem[];
  unfit?: string[];
  occupancy: number;
  products?: { id: string; descricao: string; comprimentoUtil: string | number; larguraUtil: string | number; alturaUtil: string | number; pesoKg?: string | number | null; sku?: string | null }[];
  routeClients?: { id: string; nome: string }[];
}

export default function TruckViewer3DPage() {
  const [data, setData] = useState<ViewerData | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("client");
  const [hoveredItem, setHoveredItem] = useState<PackedItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<PackedItem | null>(null);
  const [unfitDetailItem, setUnfitDetailItem] = useState<null | {
    productId: string; productDesc: string; clientNome: string; stopId: number; qte: number;
    comprimento: number; largura: number; altura: number; peso: number; sku?: string | null;
  }>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem("truckViewer3DData");
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        setData(parsed);
      } catch {
        console.error("Erro ao parsear dados da sessão");
      }
    }
  }, []);

  const clientMap = useMemo(() => {
    if (!data) return {};
    const map: Record<string, { nome: string; color: string; stopId: number }> = {};
    let colorIndex = 0;
    
    const sortedPacked = [...data.packed].sort((a, b) => a.stopId - b.stopId);
    
    for (const item of sortedPacked) {
      if (!map[item.clientId]) {
        map[item.clientId] = {
          nome: item.clientNome,
          color: CLIENT_COLORS[colorIndex % CLIENT_COLORS.length],
          stopId: item.stopId
        };
        colorIndex++;
      }
    }
    return map;
  }, [data]);

  const clientColors = useMemo(() => {
    const colors: Record<string, string> = {};
    for (const [id, info] of Object.entries(clientMap)) {
      colors[id] = info.color;
    }
    return colors;
  }, [clientMap]);

  // Decodifica os itens que não couberam — enriquecido com dados do catálogo de produtos
  const parsedUnfit = useMemo(() => {
    if (!data?.unfit) return [];

    interface UnfitGroup {
      productId: string;
      productDesc: string;
      clientId: string;
      clientNome: string;
      stopId: number;
      qte: number;
      comprimento: number;
      largura: number;
      altura: number;
      peso: number;
      sku?: string | null;
    }
    const groups: Record<string, UnfitGroup> = {};

    for (const name of data.unfit) {
      const parts = name.split("__");
      if (parts.length >= 3) {
        const productId = parts[0];
        const clientId = parts[1];
        const stopId = parseInt(parts[2], 10);

        // Resolve produto — primeiro do catálogo completo, depois de packed
        const catalogProduct = data.products?.find(p => p.id === productId);
        const packedProduct = data.packed.find(p => p.produto.id === productId)?.produto;
        const productDesc = catalogProduct?.descricao || packedProduct?.descricao || `Produto (${productId.slice(0, 8)})`;

        // Resolve cliente — do routeClients ou packed
        const catalogClient = data.routeClients?.find(c => c.id === clientId);
        const packedClient = data.packed.find(p => p.clientId === clientId);
        const clientNome = catalogClient?.nome || packedClient?.clientNome || `Cliente (${clientId.slice(0, 8)})`;

        const key = `${productId}__${clientId}`;
        if (groups[key]) {
          groups[key].qte++;
        } else {
          groups[key] = {
            productId,
            productDesc,
            clientId,
            clientNome,
            stopId,
            qte: 1,
            comprimento: Number(catalogProduct?.comprimentoUtil || packedProduct?.comprimentoUtil || 0),
            largura:     Number(catalogProduct?.larguraUtil    || packedProduct?.larguraUtil    || 0),
            altura:      Number(catalogProduct?.alturaUtil     || packedProduct?.alturaUtil     || 0),
            peso:        Number(catalogProduct?.pesoKg         || packedProduct?.pesoKg         || 0),
            sku:         catalogProduct?.sku,
          };
        }
      }
    }
    return Object.values(groups);
  }, [data]);

  // Calcula estatísticas consolidadas por cliente (Carregados vs Excedentes)
  const clientStats = useMemo(() => {
    if (!data) return [];
    
    interface ClientStat {
      clientId: string;
      nome: string;
      stopId: number;
      color: string;
      packedQte: number;
      unfitQte: number;
      volumePackedM3: number;
    }
    
    const stats: Record<string, ClientStat> = {};
    
    // 1. Processar itens empacotados
    for (const item of data.packed) {
      if (!stats[item.clientId]) {
        stats[item.clientId] = {
          clientId: item.clientId,
          nome: item.clientNome,
          stopId: item.stopId,
          color: clientColors[item.clientId] || "#94a3b8",
          packedQte: 0,
          unfitQte: 0,
          volumePackedM3: 0,
        };
      }
      stats[item.clientId].packedQte++;
      stats[item.clientId].volumePackedM3 += (item.w * item.h * item.d) / 1000000;
    }
    
    // 2. Processar itens que não couberam
    for (const unfitItem of parsedUnfit) {
      if (!stats[unfitItem.clientId]) {
        stats[unfitItem.clientId] = {
          clientId: unfitItem.clientId,
          nome: unfitItem.clientNome,
          stopId: unfitItem.stopId,
          color: clientColors[unfitItem.clientId] || "#94a3b8",
          packedQte: 0,
          unfitQte: 0,
          volumePackedM3: 0,
        };
      }
      stats[unfitItem.clientId].unfitQte += unfitItem.qte;
    }
    
    // Ordena as estatísticas por ID da parada (LIFO - Ordem de Descarga)
    return Object.values(stats).sort((a, b) => a.stopId - b.stopId);
  }, [data, clientColors, parsedUnfit]);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center bg-zinc-950 text-white min-h-[calc(100vh-64px)]">
        <p className="text-lg">Nenhum dado de visualização encontrado. Gere a cubagem na tela de carregamento.</p>
      </div>
    );
  }

  const { vehicle, packed, occupancy, unfit = [] } = data;
  const vW = Number(vehicle.larguraUtil) || 0;
  const vH = Number(vehicle.alturaUtil) || 0;
  const vD = Number(vehicle.comprimentoUtil) || 0;
  const cameraZ = Math.max(vW, vH, vD) * 1.8;
  const cx = vW / 2, cy = vH / 2, cz = vD / 2;

  return (
    <div className="w-full h-full flex flex-col bg-zinc-950 font-sans overflow-hidden">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 h-14 bg-zinc-900 border-b border-zinc-800 shrink-0 gap-4">
        {/* Left: title + occupancy + alert */}
        <div className="flex items-center gap-4 min-w-0">
          <span className="text-white font-bold text-base tracking-tight whitespace-nowrap">📦 Visualização 3D</span>

          <div className="flex items-center gap-2.5 bg-zinc-950/60 px-3 py-1.5 rounded-lg border border-zinc-800">
            <div className="h-2 w-24 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(occupancy, 100)}%`,
                  background: occupancy > 90 ? "#ef4444" : occupancy > 70 ? "#f59e0b" : "#22c55e",
                }}
              />
            </div>
            <span className={`text-xs font-bold whitespace-nowrap ${occupancy > 90 ? "text-red-400" : occupancy > 70 ? "text-amber-400" : "text-green-400"}`}>
              {occupancy.toFixed(1)}% ocupado
            </span>
          </div>

          {unfit.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 bg-red-950/60 px-3 py-1.5 rounded-lg border border-red-800/80 text-red-400 text-xs font-bold whitespace-nowrap">
              <AlertTriangle className="size-3.5 shrink-0" />
              {unfit.length} excedentes
            </div>
          )}
        </div>

        {/* Right: color mode + regerar */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800">
            <button
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${colorMode === "client" ? "bg-orange-600 text-white shadow-sm" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
              onClick={() => setColorMode("client")}
            >
              Por Cliente
            </button>
            <button
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${colorMode === "zone" ? "bg-orange-600 text-white shadow-sm" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}
              onClick={() => setColorMode("zone")}
            >
              Por Zona
            </button>
          </div>

          <a
            href="/carregamentos/novo"
            className="flex items-center gap-2 bg-orange-600 hover:bg-orange-500 active:scale-95 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-md"
          >
            ↩ Regerar Cubagem
          </a>
        </div>
      </div>

      {/* ── Body: left sidebar + 3D canvas ─────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Left Sidebar */}
        <div className="w-[300px] bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0 overflow-y-auto">

          {/* Specs */}
          <div className="px-5 py-5 border-b border-zinc-800/60">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Info className="size-3.5 text-orange-500" /> Dimensões do Baú
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[{ label: "Comprimento", value: `${vD} cm` }, { label: "Largura", value: `${vW} cm` }, { label: "Altura", value: `${vH} cm` }].map((d) => (
                <div key={d.label} className="bg-zinc-950/50 rounded-xl p-3 border border-zinc-800/60 text-center">
                  <p className="text-zinc-500 text-[10px] font-semibold mb-1">{d.label}</p>
                  <p className="text-zinc-100 font-bold text-sm">{d.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Unfit Report — clicável */}
          {parsedUnfit.length > 0 && (
            <div className="px-5 py-5 border-b border-red-950/60 bg-red-950/10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-red-500/20 shrink-0">
                    <AlertTriangle className="size-4 text-red-400" />
                  </div>
                  <div>
                    <p className="text-red-300 font-bold text-sm leading-tight">
                      {unfit.length} {unfit.length === 1 ? "item não coube" : "itens não couberam"}
                    </p>
                    <p className="text-zinc-500 text-[10px] mt-0.5">Clique para ver detalhes</p>
                  </div>
                </div>
                <a
                  href="/cadastros/produtos"
                  target="_blank"
                  className="text-[10px] text-orange-400 hover:text-orange-300 underline underline-offset-2 whitespace-nowrap"
                >
                  Ver catálogo →
                </a>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {parsedUnfit.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setUnfitDetailItem(item)}
                    className="w-full text-left bg-red-950/40 hover:bg-red-950/70 active:scale-[0.98] rounded-xl p-3.5 border border-red-900/30 hover:border-red-700/60 transition-all flex justify-between items-start gap-3 group cursor-pointer"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-red-200 group-hover:text-red-100 font-semibold text-xs leading-snug">{item.productDesc}</p>
                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span className="bg-red-900/40 text-red-300 font-bold px-1.5 py-0.5 rounded text-[9px]">Parada {item.stopId}</span>
                        <span className="text-zinc-500 text-[10px] truncate">{item.clientNome}</span>
                      </div>
                      {item.comprimento > 0 && (
                        <p className="text-zinc-600 text-[9px] mt-1">{item.comprimento}×{item.largura}×{item.altura} cm</p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="bg-red-600 text-white font-extrabold px-2 py-1 rounded-lg text-[11px]">×{item.qte}</span>
                      <span className="text-zinc-600 text-[9px] group-hover:text-zinc-400 transition-colors">detalhes →</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Client / Zone section */}
          <div className="px-5 py-5 flex-1">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-4">
              {colorMode === "client" ? "Clientes · Ordem LIFO" : "Zonas de Estiva"}
            </p>

            {colorMode === "client" ? (
              <div className="space-y-3">
                {clientStats.map((stat, idx) => {
                  const totalCount = stat.packedQte + stat.unfitQte;
                  const pct = totalCount > 0 ? (stat.packedQte / totalCount) * 100 : 0;
                  const allOk = stat.unfitQte === 0;
                  return (
                    <div key={idx} className="bg-zinc-950/40 rounded-xl p-4 border border-zinc-800/60 hover:border-zinc-700 transition-colors flex flex-col gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-4 h-4 rounded-full mt-0.5 shrink-0 ring-2 ring-zinc-700" style={{ backgroundColor: stat.color }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-zinc-100 font-bold text-sm leading-snug truncate">{stat.nome}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="bg-zinc-800 text-zinc-400 text-[10px] font-bold px-1.5 py-0.5 rounded">Parada {stat.stopId}</span>
                            <span className="text-orange-400 text-[10px] font-semibold">{stat.volumePackedM3.toFixed(2)} m³</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[10px] font-semibold mb-1.5">
                          <span className="text-zinc-500">Carregamento</span>
                          <span className={allOk ? "text-green-400" : "text-amber-400"}>{stat.packedQte}/{totalCount} · {pct.toFixed(0)}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: allOk ? "#22c55e" : "#f59e0b" }} />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <span className="flex items-center gap-1 bg-green-950/40 border border-green-900/30 text-green-400 text-[10px] font-semibold px-2 py-1 rounded-lg">
                          <CheckCircle className="size-3" /> {stat.packedQte} carregados
                        </span>
                        {stat.unfitQte > 0 && (
                          <span className="flex items-center gap-1 bg-red-950/40 border border-red-900/30 text-red-400 text-[10px] font-semibold px-2 py-1 rounded-lg">
                            <AlertTriangle className="size-3" /> {stat.unfitQte} de fora
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                {(["FUNDO", "MEIO", "PORTA"] as Zone[]).map((z) => (
                  <div key={z} className="flex items-start gap-3 bg-zinc-950/40 p-4 rounded-xl border border-zinc-800/60">
                    <div className="w-5 h-5 rounded-md border border-zinc-700 shrink-0 mt-0.5" style={{ backgroundColor: ZONE_CONFIG[z].color }} />
                    <div>
                      <p className="text-zinc-200 font-bold text-sm">{ZONE_CONFIG[z].label}</p>
                      <p className="text-zinc-500 text-[11px] mt-0.5">
                        {z === "FUNDO" ? "Carregado primeiro · último a sair" : z === "MEIO" ? "Carga intermediária" : "Último a entrar · próximo à porta"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 3D Canvas */}
        <div className="flex-1 relative cursor-crosshair">
          <Canvas
            camera={{ position: [cx + cameraZ * 0.5, cy + cameraZ * 0.6, cz + cameraZ * 0.7], fov: 45, near: 1, far: 20000 }}
            gl={{ powerPreference: "high-performance", antialias: true, stencil: false, depth: true }}
            frameloop="demand"
          >
            <Scene
              vW={vW} vH={vH} vD={vD}
              packed={packed}
              colorMode={colorMode}
              clientColors={clientColors}
              onItemHover={setHoveredItem}
              onItemClick={setSelectedItem}
              hoveredItemId={hoveredItem?.id || null}
              selectedItemId={selectedItem?.id || null}
            />
          </Canvas>

          {hoveredItem && !selectedItem && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 pointer-events-none z-10">
              <div className="bg-zinc-950/95 border border-zinc-700 rounded-full px-5 py-2.5 shadow-2xl flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: colorMode === "client" ? clientColors[hoveredItem.clientId] : hoveredItem.zoneColor }} />
                <span className="text-white font-semibold text-sm truncate max-w-xs">{hoveredItem.produto.descricao}</span>
                <span className="text-zinc-500 text-xs">· clique para detalhes</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-6 py-2 bg-zinc-950 border-t border-zinc-800 text-zinc-500 text-xs shrink-0 flex items-center justify-between">
        <span className="text-zinc-400 font-semibold">{packed.length} itens no caminhão</span>
        <div className="flex gap-5">
          <span>🖱 Arrastar · Girar</span>
          <span>📜 Scroll · Zoom</span>
          <span>👆 Clicar · Selecionar</span>
        </div>
      </div>

      {/* ── Modal: Detalhes do Item Excedente ──────────────────────────── */}
      {unfitDetailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setUnfitDetailItem(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              boxShadow: "0 25px 80px rgba(0,0,0,0.5)",
              width: "440px",
              maxWidth: "90vw",
              overflow: "hidden",
              fontFamily: "sans-serif",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "24px 24px 16px", borderBottom: "1px solid #f1f5f9" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "#fee2e2", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <AlertTriangle style={{ width: 20, height: 20, color: "#ef4444" }} />
                </div>
                <div>
                  <h2 style={{ color: "#0f172a", fontWeight: 700, fontSize: 16, lineHeight: "1.3", margin: 0 }}>{unfitDetailItem.productDesc}</h2>
                  {unfitDetailItem.sku && <p style={{ color: "#94a3b8", fontSize: 12, margin: "4px 0 0" }}>SKU: {unfitDetailItem.sku}</p>}
                </div>
              </div>
              <button onClick={() => setUnfitDetailItem(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8", fontSize: 20, lineHeight: 1, marginTop: 2 }}>✕</button>
            </div>

            {/* Body */}
            <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>

              {/* Destino + Quantidade */}
              <div style={{ display: "flex", alignItems: "center", gap: 12, background: "#f8fafc", borderRadius: 12, padding: "14px 16px", border: "1px solid #e2e8f0" }}>
                <MapPin style={{ width: 16, height: 16, color: "#ea580c", flexShrink: 0 }} />
                <div>
                  <p style={{ color: "#64748b", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 2px" }}>Destino</p>
                  <p style={{ color: "#0f172a", fontWeight: 700, fontSize: 14, margin: 0 }}>{unfitDetailItem.clientNome}</p>
                  <p style={{ color: "#94a3b8", fontSize: 12, margin: "2px 0 0" }}>Parada {unfitDetailItem.stopId}</p>
                </div>
                <div style={{ marginLeft: "auto", textAlign: "right" }}>
                  <p style={{ color: "#64748b", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 2px" }}>Excedentes</p>
                  <p style={{ color: "#ef4444", fontWeight: 900, fontSize: 28, lineHeight: 1, margin: 0 }}>{unfitDetailItem.qte}</p>
                  <p style={{ color: "#94a3b8", fontSize: 10, margin: "2px 0 0" }}>unidades</p>
                </div>
              </div>

              {/* Dimensões */}
              {unfitDetailItem.comprimento > 0 && (
                <div>
                  <p style={{ color: "#64748b", fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", margin: "0 0 8px" }}>Dimensões</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                    {[["Comprimento", unfitDetailItem.comprimento], ["Largura", unfitDetailItem.largura], ["Altura", unfitDetailItem.altura]].map(([label, val]) => (
                      <div key={String(label)} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 8px", textAlign: "center" }}>
                        <p style={{ color: "#94a3b8", fontSize: 9, fontWeight: 600, margin: "0 0 4px" }}>{label}</p>
                        <p style={{ color: "#0f172a", fontWeight: 700, fontSize: 14, margin: 0 }}>{val} cm</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Peso + Volume */}
              <div style={{ display: "flex", gap: 8 }}>
                {unfitDetailItem.peso > 0 && (
                  <div style={{ flex: 1, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                    <Package style={{ width: 14, height: 14, color: "#94a3b8" }} />
                    <span style={{ color: "#64748b", fontSize: 12 }}>Peso</span>
                    <span style={{ color: "#0f172a", fontWeight: 700, fontSize: 14, marginLeft: "auto" }}>{unfitDetailItem.peso} kg</span>
                  </div>
                )}
                {unfitDetailItem.comprimento > 0 && (
                  <div style={{ flex: 1, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                    <Info style={{ width: 14, height: 14, color: "#94a3b8" }} />
                    <span style={{ color: "#64748b", fontSize: 12 }}>Volume</span>
                    <span style={{ color: "#0f172a", fontWeight: 700, fontSize: 14, marginLeft: "auto" }}>
                      {((unfitDetailItem.comprimento * unfitDetailItem.largura * unfitDetailItem.altura) / 1_000_000).toFixed(3)} m³
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div style={{ padding: "0 24px 24px", display: "flex", gap: 10 }}>
              <button
                onClick={() => setUnfitDetailItem(null)}
                style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1px solid #e2e8f0", background: "#ffffff", color: "#64748b", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                Fechar
              </button>
              <a
                href="/cadastros/produtos"
                target="_blank"
                style={{ flex: 1, padding: "10px", borderRadius: 10, background: "#ea580c", color: "#ffffff", fontSize: 13, fontWeight: 700, textAlign: "center", textDecoration: "none" }}
              >
                Ver no Catálogo →
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
