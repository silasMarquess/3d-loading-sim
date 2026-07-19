"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Text, Edges } from "@react-three/drei";
import * as THREE from "three";
import { PackedItem, Vehicle, ZONE_CONFIG, Zone } from "@/lib/packing/engine";

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Wireframe translúcido do baú */
function TruckFrame({ w, h, d }: { w: number; h: number; d: number }) {
  return (
    <mesh position={[w / 2, h / 2, d / 2]}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial
        color="#94a3b8"
        transparent
        opacity={0.06}
        side={THREE.BackSide}
      />
      <Edges color="#64748b" />
    </mesh>
  );
}

/** Planos coloridos das 3 zonas */
function ZonePlanes({ vehicleW, vehicleH, vehicleD }: { vehicleW: number; vehicleH: number; vehicleD: number }) {
  const third = vehicleD / 3;
  const zones: { zone: Zone; offset: number }[] = [
    { zone: "FUNDO", offset: 0 },
    { zone: "MEIO", offset: third },
    { zone: "PORTA", offset: third * 2 },
  ];

  return (
    <>
      {zones.map(({ zone, offset }) => (
        <mesh key={zone} position={[vehicleW / 2, vehicleH / 2, offset + third / 2]}>
          <boxGeometry args={[vehicleW, vehicleH, third]} />
          <meshStandardMaterial
            color={ZONE_CONFIG[zone].color}
            transparent
            opacity={0.09}
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
  );
}

/** Caixa de produto empacotada */
function PackedBox({ item }: { item: PackedItem }) {
  const w = Math.max(0.1, item.w - 2);
  const h = Math.max(0.1, item.h - 2);
  const d = Math.max(0.1, item.d - 2);

  return (
    <mesh position={[item.x + item.w / 2, item.y + item.h / 2, item.z + item.d / 2]}>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={item.zoneColor} roughness={0.8} />
    </mesh>
  );
}

/** Label "PORTA" na frente do baú */
function DoorLabel({ vehicleW, vehicleD }: { vehicleW: number; vehicleD: number }) {
  return (
    <Text
      position={[vehicleW / 2, -2, vehicleD + 1]}
      fontSize={4}
      color="#22c55e"
      anchorX="center"
      anchorY="middle"
    >
      PORTA
    </Text>
  );
}

// ─── Componente que destrói contextos WebGL do Google Maps ────────────────────

function killGoogleMapsWebGL() {
  // O Google Maps cria canvas WebGL que seguram o contexto da GPU.
  // Precisamos liberar esses contextos antes de criar o do Three.js.
  const allCanvases = document.querySelectorAll("canvas");
  allCanvases.forEach((canvas) => {
    // Identifica canvas do Google Maps (geralmente dentro de .gm-style)
    const isGoogleMaps = canvas.closest(".gm-style") || canvas.closest("[data-google-maps]");
    if (isGoogleMaps) {
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (gl) {
        const ext = gl.getExtension("WEBGL_lose_context");
        if (ext) {
          ext.loseContext();
        }
      }
    }
  });
}

// ─── Cena 3D completa ────────────────────────────────────────────────────────

function Scene({
  vW, vH, vD, packed,
}: {
  vW: number; vH: number; vD: number; packed: PackedItem[];
}) {
  const centerX = vW / 2;
  const centerY = vH / 2;
  const centerZ = vD / 2;
  const invalidate = useThree((state) => state.invalidate);

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[vW * 2, vH * 3, vD * 2]} intensity={0.8} />
      <directionalLight position={[-vW, vH, -vD]} intensity={0.3} />

      <OrbitControls
        target={[centerX, centerY, centerZ]}
        enablePan={true}
        maxPolarAngle={Math.PI}
        onChange={() => invalidate()}
      />

      {/* Chão */}
      <mesh position={[centerX, -0.2, centerZ]}>
        <boxGeometry args={[vW + 10, 0.4, vD + 10]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      {/* Baú (wireframe) */}
      <TruckFrame w={vW} h={vH} d={vD} />

      {/* Zonas coloridas */}
      <ZonePlanes vehicleW={vW} vehicleH={vH} vehicleD={vD} />

      {/* Label porta */}
      <DoorLabel vehicleW={vW} vehicleD={vD} />

      {/* Itens empacotados */}
      {packed.map((item, index) => (
        <PackedBox key={`${item.id}-${index}`} item={item} />
      ))}

      <axesHelper args={[10]} />
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface TruckViewer3DProps {
  vehicle: Vehicle;
  packed: PackedItem[];
  occupancy: number;
}

export function TruckViewer3D({ vehicle, packed, occupancy }: TruckViewer3DProps) {
  const vW = Number(vehicle.larguraUtil) || 0;
  const vH = Number(vehicle.alturaUtil) || 0;
  const vD = Number(vehicle.comprimentoUtil) || 0;

  const cameraZ = Math.max(vW, vH, vD) * 2;
  const centerX = vW / 2;
  const centerY = vH / 2;
  const centerZ = vD / 2;

  // Estado para montagem tardia do Canvas — dá tempo para liberar contextos WebGL
  const [canvasReady, setCanvasReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 1. Destrói contextos WebGL do Google Maps
    killGoogleMapsWebGL();

    // 2. Espera um pouco para a GPU liberar os contextos
    const timer = setTimeout(() => {
      setCanvasReady(true);
    }, 500);

    return () => {
      clearTimeout(timer);
      setCanvasReady(false);
    };
  }, []);

  // Listener para Context Lost/Restored no canvas do Three.js
  const handleCreated = useCallback((state: any) => {
    const canvas = state.gl.domElement as HTMLCanvasElement;

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      console.warn("Three.js WebGL Context Lost — tentando restaurar...");
      setContextLost(true);
    });

    canvas.addEventListener("webglcontextrestored", () => {
      console.log("Three.js WebGL Context Restored!");
      setContextLost(false);
    });
  }, []);

  // Retry automático: se o contexto for perdido, desmonta e remonta o Canvas
  useEffect(() => {
    if (contextLost) {
      setCanvasReady(false);
      killGoogleMapsWebGL();
      const timer = setTimeout(() => {
        setContextLost(false);
        setCanvasReady(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [contextLost]);

  if (vW === 0 || vH === 0 || vD === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        Veículo sem dimensões cadastradas.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-900 rounded-xl">
      {/* Header com ocupação */}
      <div className="flex items-center justify-between px-3 py-2 bg-zinc-50 dark:bg-zinc-800/60 border-b rounded-t-xl shrink-0">
        <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
          Visualização 3D do Baú
        </span>
        <div className="flex items-center gap-2">
          <div
            className="h-2 rounded-full bg-primary/20 dark:bg-zinc-700 overflow-hidden"
            style={{ width: "80px" }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(occupancy, 100)}%`,
                background:
                  occupancy > 90
                    ? "#ef4444"
                    : occupancy > 70
                    ? "#f59e0b"
                    : "#22c55e",
              }}
            />
          </div>
          <span
            className={`text-xs font-bold ${
              occupancy > 90
                ? "text-red-500"
                : occupancy > 70
                ? "text-amber-500"
                : "text-green-600"
            }`}
          >
            {occupancy.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Canvas 3D */}
      <div className="flex-1 relative min-h-0 w-full overflow-hidden bg-zinc-900 rounded-b-xl" ref={canvasContainerRef}>
        <div className="absolute inset-0">
          {canvasReady && !contextLost ? (
            <Canvas
              camera={{
                position: [centerX + cameraZ * 0.6, centerY + cameraZ * 0.5, centerZ + cameraZ * 0.8],
                fov: 45,
                near: 1,
                far: 20000,
              }}
              gl={{
                powerPreference: "high-performance",
                antialias: false,
                stencil: false,
                depth: true,
              }}
              frameloop="demand"
              onCreated={handleCreated}
            >
              <Scene vW={vW} vH={vH} vD={vD} packed={packed} />
            </Canvas>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-2 text-zinc-400">
                <div className="animate-spin h-6 w-6 border-2 border-zinc-500 border-t-primary/50 rounded-full" />
                <span className="text-sm">{contextLost ? "Restaurando contexto 3D..." : "Preparando visualização 3D..."}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Legenda */}
      <div className="flex items-center justify-center gap-4 py-2 bg-zinc-50 dark:bg-zinc-800/60 border-t text-xs shrink-0">
        {(["FUNDO", "MEIO", "PORTA"] as Zone[]).map((z) => (
          <div key={z} className="flex items-center gap-1.5">
            <div
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: ZONE_CONFIG[z].color }}
            />
            <span className="text-zinc-600 dark:text-zinc-400 font-medium">
              {z}
            </span>
          </div>
        ))}
        <span className="text-zinc-400 ml-2">| Arraste para girar</span>
      </div>
    </div>
  );
}
