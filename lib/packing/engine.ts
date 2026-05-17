import { pack3D, RotationType } from "binpackingjs/3d";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Vehicle {
  id?: string;
  comprimentoUtil: string | number; // cm
  larguraUtil: string | number;     // cm
  alturaUtil: string | number;      // cm
  capacidadeKg?: string | number | null;
}

export interface Product {
  id: string;
  descricao: string;
  comprimentoUtil: string | number; // cm
  larguraUtil: string | number;     // cm
  alturaUtil: string | number;      // cm
}

export interface ClientMapData {
  id: string;
  nome: string;
}

export interface LoadingItem {
  produtoId: string;
  quantidade: number;
}

export interface ClientItems {
  [clientId: string]: LoadingItem[];
}

// Zona do baú (LIFO: Fundo = carrega primeiro = última parada)
export type Zone = "FUNDO" | "MEIO" | "PORTA";

export interface PackedItem {
  id: string;          // único: produtoId + clientIndex + itemIndex
  clientId: string;
  clientNome: string;
  stopId: number;      // 1 = primeira parada (PORTA), n = última (FUNDO)
  produto: Product;
  quantidade: number;  // quantidade deste grupo (sempre 1 no resultado empacotado individual)
  // Posição no baú (cm) retornada pelo packer
  x: number;
  y: number;
  z: number;
  // Dimensões finais usadas
  w: number;
  h: number;
  d: number;
  // Zona simplificada para o carregador
  zone: Zone;
  zoneColor: string;   // hex
}

export interface PackingResult {
  packed: PackedItem[];
  unfit: string[];     // nomes de itens que não couberam
  occupancy: number;   // 0-100%
  totalVolumePacked: number;  // cm³
  vehicleVolume: number;      // cm³
}

// ─── Modos de Empacotamento ──────────────────────────────────────────────────

export type PackingMode = "eficiente" | "pratica" | "rapida";

export const PACKING_MODES: Record<PackingMode, {
  label: string;
  description: string;
  icon: string;
}> = {
  eficiente: {
    label: "Mais Eficiente",
    description: "Otimiza o espaço ao máximo. Itens podem ficar em pé, de lado ou deitados.",
    icon: "📦",
  },
  pratica: {
    label: "Mais Prática",
    description: "Itens ficam em posições fáceis de montar. Giro horizontal permitido.",
    icon: "🔧",
  },
  rapida: {
    label: "Mais Rápida",
    description: "Itens sempre deitados na posição original. Empilhamento simples e rápido.",
    icon: "⚡",
  },
};

// ─── Paleta de Zonas ─────────────────────────────────────────────────────────

export const ZONE_CONFIG: Record<Zone, { color: string; label: string; colorThree: string }> = {
  PORTA: { color: "#22c55e", label: "🟢 Porta (Carregar por Último)", colorThree: "#22c55e" },
  MEIO:  { color: "#f59e0b", label: "🟡 Meio",                       colorThree: "#f59e0b" },
  FUNDO: { color: "#ef4444", label: "🔴 Fundo (Carregar Primeiro)",  colorThree: "#ef4444" },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function n(v: string | number | null | undefined): number {
  return Number(v) || 0;
}

/**
 * Determina a zona baseada na posição Z do item no baú.
 * Z cresce do fundo para a porta (convention: 0 = fundo, comprimentoUtil = porta).
 */
function resolveZone(zPos: number, vehicleDepth: number): Zone {
  const ratio = zPos / vehicleDepth;
  if (ratio < 0.33) return "FUNDO";
  if (ratio < 0.67) return "MEIO";
  return "PORTA";
}

// ─── Motor Principal Simplificado ─────────────────────────────────────────────

export function computePacking(
  vehicle: Vehicle,
  routeClients: ClientMapData[],
  clientItems: ClientItems,
  products: Product[],
  mode: PackingMode = "eficiente"
): PackingResult {
  const vehicleW = n(vehicle.larguraUtil);
  const vehicleH = n(vehicle.alturaUtil);
  const vehicleD = n(vehicle.comprimentoUtil);
  const vehicleVolume = vehicleW * vehicleH * vehicleD;

  if (vehicleW === 0 || vehicleH === 0 || vehicleD === 0) {
    return { packed: [], unfit: [], occupancy: 0, totalVolumePacked: 0, vehicleVolume: 0 };
  }

  const totalStops = routeClients.length;
  const packed: PackedItem[] = [];
  const unfit: string[] = [];
  let totalVolumePacked = 0;

  // Rotations by mode
  const rotationsByMode: Record<PackingMode, Array<[number, number, number]>> = {
    eficiente: [
      [0, 1, 2], // WHD (Original)
      [1, 0, 2], // HWD
      [1, 2, 0], // HDW
      [2, 1, 0], // DHW
      [2, 0, 1], // DWH
      [0, 2, 1], // WDH
    ],
    pratica: [
      [0, 1, 2], // WHD (Original)
      [0, 2, 1], // WDH (Horizontal spin 90deg)
    ],
    rapida: [
      [0, 1, 2], // WHD (No rotation)
    ],
  };

  const allowedRotations = rotationsByMode[mode];

  // Helper 2D overlap checker
  function overlaps2D(min1: number, size1: number, min2: number, size2: number): boolean {
    return min1 < min2 + size2 && min1 + size1 > min2;
  }

  // Helper 3D intersection checker
  function intersects3D(
    x1: number, y1: number, z1: number, w1: number, h1: number, d1: number,
    x2: number, y2: number, z2: number, w2: number, h2: number, d2: number
  ): boolean {
    return (
      x1 < x2 + w2 && x1 + w1 > x2 &&
      y1 < y2 + h2 && y1 + h1 > y2 &&
      z1 < z2 + d2 && z1 + d1 > z2
    );
  }

  // Extreme Points (Corner points) for the truck
  let candidatePoints: Array<[number, number, number]> = [[0, 0, 0]];

  // Process clients sequentially from last stop (FUNDO, packed first) to first stop (PORTA, packed last)
  for (let i = totalStops - 1; i >= 0; i--) {
    const client = routeClients[i];
    const stopId = i + 1; // 1-indexed
    const items = clientItems[client.id] || [];

    // Gather individual items for this client
    interface ClientBox {
      name: string;
      w: number;
      h: number;
      d: number;
      produto: Product;
    }
    const itemsForClient: ClientBox[] = [];

    for (const item of items) {
      const product = products.find((p) => p.id === item.produtoId);
      if (!product) continue;

      const w = Math.max(1, n(product.larguraUtil));
      const h = Math.max(1, n(product.alturaUtil));
      const d = Math.max(1, n(product.comprimentoUtil));

      for (let q = 0; q < item.quantidade; q++) {
        itemsForClient.push({
          name: `${product.id}__${client.id}__${stopId}__${q}`,
          w,
          h,
          d,
          produto: product,
        });
      }
    }

    if (itemsForClient.length === 0) continue;

    // Sort boxes for this client by volume descending to optimize space packing
    itemsForClient.sort((a, b) => (b.w * b.h * b.d) - (a.w * a.h * a.d));

    // Try to pack each item of this stop
    for (const box of itemsForClient) {
      let bestPoint: [number, number, number] | null = null;
      let bestRotatedDim: [number, number, number] | null = null;

      // Sort candidate points: back first (min Z), then bottom (min Y), then left (min X)
      // This is the Back-Bottom-Left heuristic for stable and realistic loading
      candidatePoints.sort((a, b) => {
        if (a[2] !== b[2]) return a[2] - b[2];
        if (a[1] !== b[1]) return a[1] - b[1];
        return a[0] - b[0];
      });

      // Search for the first valid candidate point and rotation
      pointLoop: for (const [cx, cy, cz] of candidatePoints) {
        for (const rot of allowedRotations) {
          const originalDims = [box.w, box.h, box.d];
          const pw = originalDims[rot[0]]!;
          const ph = originalDims[rot[1]]!;
          const pd = originalDims[rot[2]]!;

          // Constraint 1: Check if box fits inside truck boundary
          if (cx + pw > vehicleW || cy + ph > vehicleH || cz + pd > vehicleD) {
            continue;
          }

          // Constraint 2: Check for 3D intersection with any already packed items
          let hasIntersection = false;
          for (const item of packed) {
            if (intersects3D(cx, cy, cz, pw, ph, pd, item.x, item.y, item.z, item.w, item.h, item.d)) {
              hasIntersection = true;
              break;
            }
          }
          if (hasIntersection) continue;

          // Constraint 3: Strict LIFO check
          // If this new item overlaps horizontally/vertically in projection with any already packed item,
          // it must be loaded IN FRONT of it (larger or equal Z coordinate).
          // Packed items of LATER stops are already in 'packed' (as we iterate stops from last to first).
          let violatesLIFO = false;
          for (const item of packed) {
            if (item.stopId > stopId) { // Item belongs to a later stop (discharged later, should be closer to FUNDO)
              // Overlaps in 2D projection?
              if (overlaps2D(cx, pw, item.x, item.w) && overlaps2D(cy, ph, item.y, item.h)) {
                // If the new item is behind or overlaps in depth with the later stop item, it's a violation!
                if (cz < item.z + item.d) {
                  violatesLIFO = true;
                  break;
                }
              }
            }
          }
          if (violatesLIFO) continue;

          // If we reach here, this point and rotation are 100% valid!
          bestPoint = [cx, cy, cz];
          bestRotatedDim = [pw, ph, pd];
          break pointLoop;
        }
      }

      if (bestPoint && bestRotatedDim) {
        const [bx, by, bz] = bestPoint;
        const [bw, bh, bd] = bestRotatedDim;
        const zone = resolveZone(bz, vehicleD);

        totalVolumePacked += bw * bh * bd;

        packed.push({
          id: box.name,
          clientId: client.id,
          clientNome: client.nome,
          stopId,
          produto: box.produto,
          quantidade: 1,
          x: bx,
          y: by,
          z: bz,
          w: bw,
          h: bh,
          d: bd,
          zone,
          zoneColor: ZONE_CONFIG[zone].color,
        });

        // Generate 3 new candidate points from this packed box
        candidatePoints.push(
          [bx + bw, by, bz],
          [bx, by + bh, bz],
          [bx, by, bz + bd]
        );

        // Deduplicate candidate points to optimize performance
        candidatePoints = candidatePoints.filter(
          (p, idx) => candidatePoints.findIndex(o => o[0] === p[0] && o[1] === p[1] && o[2] === p[2]) === idx
        );

        // Filter candidate points that are outside truck boundaries
        candidatePoints = candidatePoints.filter(
          ([px, py, pz]) => px < vehicleW && py < vehicleH && pz < vehicleD
        );
      } else {
        // Item could not fit under LIFO constraints and space limit
        unfit.push(box.name);
      }
    }
  }

  const occupancy = vehicleVolume > 0 ? (totalVolumePacked / vehicleVolume) * 100 : 0;

  return { packed, unfit, occupancy, totalVolumePacked, vehicleVolume };
}
