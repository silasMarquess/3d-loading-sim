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
  pesoKg?: string | number | null;
  // Legacy fields — kept for type compatibility only, not used by engine
  podeDeitar?: boolean | null;
  podeDeLado?: boolean | null;
  faceObrigatoriaCima?: string | null;
  limiteCargaSobreProdutoKg?: string | number | null;
  paddingLogisticoMm?: string | number | null;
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
  id: string;
  clientId: string;
  clientNome: string;
  stopId: number;      // 1 = primeira parada (PORTA), n = última (FUNDO)
  produto: Product;
  quantidade: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  zone: Zone;
  zoneColor: string;
}

export interface PackingResult {
  packed: PackedItem[];
  unfit: string[];
  occupancy: number;         // 0–100%
  totalVolumePacked: number; // cm³
  vehicleVolume: number;     // cm³
  totalWeightPacked: number; // kg
  weightLimitExceeded: boolean;
}

// ─── Modos de Empacotamento ──────────────────────────────────────────────────

export type PackingMode = "eficiente" | "pratica";

export const PACKING_MODES: Record<PackingMode, {
  label: string;
  description: string;
  icon: string;
}> = {
  eficiente: {
    label: "Mais Eficiente",
    description: "Máximo aproveitamento de espaço. Todas as rotações permitidas.",
    icon: "📦",
  },
  pratica: {
    label: "Mais Prática",
    description: "Rotação horizontal apenas. Fácil de montar na prática.",
    icon: "🔧",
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

function resolveZone(zPos: number, vehicleDepth: number): Zone {
  const ratio = zPos / vehicleDepth;
  if (ratio < 0.33) return "FUNDO";
  if (ratio < 0.67) return "MEIO";
  return "PORTA";
}

function overlaps1D(min1: number, size1: number, min2: number, size2: number): boolean {
  return min1 < min2 + size2 && min1 + size1 > min2;
}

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

/**
 * Gravity drop: calcula o menor Y válido onde o item "cai" ao ser solto
 * na posição (cx, cz) com footprint (pw × pd).
 * O item desce até o topo do item mais alto que ele sobrepõe em XZ,
 * ou até o chão (Y=0) se não houver nada abaixo.
 */
function getDropY(
  cx: number, cz: number,
  pw: number, pd: number,
  packed: PackedItem[]
): number {
  let maxY = 0;
  for (const item of packed) {
    if (overlaps1D(cx, pw, item.x, item.w) && overlaps1D(cz, pd, item.z, item.d)) {
      maxY = Math.max(maxY, item.y + item.h);
    }
  }
  return maxY;
}

/**
 * Verifica se um item na posição (cx, cy, cz) com footprint (pw × pd)
 * tem suporte físico suficiente.
 * Após gravity drop, cy deve ser exatamente o topo do que está abaixo,
 * então o check é apenas: toda a base está apoiada em algo (ou no chão).
 * Usa MIN_SUPPORT_RATIO para tolerar pequenas arestas em balanço.
 */
const MIN_SUPPORT_RATIO = 0.30; // 30% — permissivo para móveis / colchões

function hasSufficientSupport(
  cx: number, cy: number, cz: number,
  pw: number, pd: number,
  packed: PackedItem[]
): boolean {
  if (cy === 0) return true; // apoiado no chão

  const baseArea = pw * pd;
  if (baseArea <= 0) return true;

  let supportedArea = 0;
  for (const item of packed) {
    // O topo do item deve coincidir com cy (tolerância 0.5 cm)
    if (Math.abs(item.y + item.h - cy) > 0.5) continue;

    const xO = Math.max(0, Math.min(cx + pw, item.x + item.w) - Math.max(cx, item.x));
    const zO = Math.max(0, Math.min(cz + pd, item.z + item.d) - Math.max(cz, item.z));
    supportedArea += xO * zO;
  }

  return supportedArea / baseArea >= MIN_SUPPORT_RATIO;
}

// ─── All 6 axis-aligned rotations ────────────────────────────────────────────
// Each tuple is [widthIdx, heightIdx, depthIdx] from the original [W, H, D]

const ALL_ROTATIONS: [number, number, number][] = [
  [0, 1, 2], // WHD — original
  [0, 2, 1], // WDH
  [1, 0, 2], // HWD
  [1, 2, 0], // HDW
  [2, 0, 1], // DWH
  [2, 1, 0], // DHW
];

const ROTATIONS_BY_MODE: Record<PackingMode, [number, number, number][]> = {
  eficiente: ALL_ROTATIONS,
  pratica:   [[0, 1, 2], [0, 2, 1]], // horizontal spin only
};

function getBoxRotations(product: Product, mode: PackingMode): [number, number, number][] {
  const baseRotations = ROTATIONS_BY_MODE[mode] || ALL_ROTATIONS;

  // Se o produto não pode deitar ou não pode de lado, a altura original (Y, índice 1) deve ser mantida.
  // Isso significa que a dimensão empacotada vertical (ph) deve ser a original (rot[1] === 1).
  if (product.podeDeitar === false || product.podeDeLado === false) {
    return baseRotations.filter(rot => rot[1] === 1);
  }

  return baseRotations;
}

// ─── Motor Principal ──────────────────────────────────────────────────────────

export function computePacking(
  vehicle: Vehicle,
  routeClients: ClientMapData[],
  clientItems: ClientItems,
  products: Product[],
  mode: PackingMode = "eficiente"
): PackingResult {
  const vW = n(vehicle.larguraUtil);
  const vH = n(vehicle.alturaUtil);
  const vD = n(vehicle.comprimentoUtil);
  const maxKg = n(vehicle.capacidadeKg);
  const vehicleVolume = vW * vH * vD;

  if (vW === 0 || vH === 0 || vD === 0) {
    return {
      packed: [], unfit: [], occupancy: 0,
      totalVolumePacked: 0, vehicleVolume: 0,
      totalWeightPacked: 0, weightLimitExceeded: false,
    };
  }

  const totalStops = routeClients.length;
  const packed: PackedItem[] = [];
  const unfitBoxes: {
    name: string;
    dims: [number, number, number];
    weight: number;
    product: Product;
    stopId: number;
    client: ClientMapData;
  }[] = [];
  let totalVolumePacked = 0;
  let totalWeightPacked = 0;

  // Extreme-point candidates — start at the truck origin
  let candidates: [number, number, number][] = [[0, 0, 0]];

  // ── Phase 1: LIFO-constrained packing ──
  for (let i = totalStops - 1; i >= 0; i--) {
    const client = routeClients[i];
    const stopId = i + 1; // 1-indexed; stopId=1 é descarregado primeiro (porta)

    const items = clientItems[client.id] || [];

    interface Box {
      name: string;
      dims: [number, number, number]; // original [W, H, D]
      weight: number;
      product: Product;
    }

    const boxes: Box[] = [];
    for (const item of items) {
      const product = products.find(p => p.id === item.produtoId);
      if (!product) continue;
      const w = Math.max(1, n(product.larguraUtil));
      const h = Math.max(1, n(product.alturaUtil));
      const d = Math.max(1, n(product.comprimentoUtil));
      const weight = n(product.pesoKg);
      for (let q = 0; q < item.quantidade; q++) {
        boxes.push({
          name: `${product.id}__${client.id}__${stopId}__${q}`,
          dims: [w, h, d],
          weight,
          product,
        });
      }
    }

    if (boxes.length === 0) continue;

    // Larger items first — fill big voids before small gaps
    boxes.sort((a, b) => (b.dims[0]*b.dims[1]*b.dims[2]) - (a.dims[0]*a.dims[1]*a.dims[2]));

    for (const box of boxes) {

      // ── Rule: Vehicle weight limit ──
      if (maxKg > 0 && totalWeightPacked + box.weight > maxKg) {
        unfitBoxes.push({
          name: box.name,
          dims: box.dims,
          weight: box.weight,
          product: box.product,
          stopId,
          client,
        });
        continue;
      }

      // ── Sort candidates ──
      // LIFO: stopId=1 → porta (Z alto). stopId=N → fundo (Z baixo).
      // Dentro do mesmo Z: y crescente (chão primeiro) → x crescente.
      const placeNearDoor = stopId === 1;
      candidates.sort((a, b) => {
        // Prioridade principal: Z
        const zCmp = placeNearDoor ? b[2] - a[2] : a[2] - b[2];
        if (zCmp !== 0) return zCmp;
        // Secundária: y crescente (bottom-up)
        if (a[1] !== b[1]) return a[1] - b[1];
        // Terciária: x crescente
        return a[0] - b[0];
      });

      let placed = false;

      const boxRotations = getBoxRotations(box.product, mode);

      // Unique (cx, cz) pairs extraídos dos candidatos para evitar
      // recalcular gravity drop repetidamente para o mesmo XZ
      const triedXZ = new Set<string>();
      const xzList: [number, number][] = [];
      for (const [cx, , cz] of candidates) {
        const key = `${cx},${cz}`;
        if (!triedXZ.has(key)) { triedXZ.add(key); xzList.push([cx, cz]); }
      }

      pointLoop: for (const [cx, cz] of xzList) {
        for (const rot of boxRotations) {
          const [d0, d1, d2] = box.dims;
          const all = [d0, d1, d2];
          const pw = all[rot[0]]!;
          const ph = all[rot[1]]!;
          const pd = all[rot[2]]!;

          // ─── Gravity drop: item cai para a superfície mais alta abaixo ───
          const cy = getDropY(cx, cz, pw, pd, packed);

          // ① Stays inside truck
          if (cx + pw > vW || cy + ph > vH || cz + pd > vD) continue;

          // ② No 3D overlap with packed items
          let collision = false;
          for (const item of packed) {
            if (intersects3D(cx, cy, cz, pw, ph, pd, item.x, item.y, item.z, item.w, item.h, item.d)) {
              collision = true;
              break;
            }
          }
          if (collision) continue;

          // ③ Suporte mínimo: ao menos MIN_SUPPORT_RATIO da base apoiada
          if (!hasSufficientSupport(cx, cy, cz, pw, pd, packed)) continue;

          // ④ LIFO rigoroso: nenhum item de parada posterior (fundo) pode estar mais próximo da porta (Z maior)
          //    do que este item, exceto se este item (parada anterior) for empilhado estritamente no TOPO do posterior.
          let lifoViolation = false;
          for (const item of packed) {
            if (item.stopId > stopId) {
              if (item.z + item.d > cz) {
                const overlapX = overlaps1D(cx, pw, item.x, item.w);
                const overlapZ = overlaps1D(cz, pd, item.z, item.d);
                if (overlapX && overlapZ) {
                  if (cy < item.y + item.h) {
                    lifoViolation = true;
                    break;
                  }
                } else {
                  lifoViolation = true;
                  break;
                }
              }
            }
          }
          if (lifoViolation) continue;

          // ✅ All constraints satisfied — place the item
          const zone = resolveZone(cz, vD);
          totalVolumePacked += pw * ph * pd;
          totalWeightPacked += box.weight;

          packed.push({
            id: box.name,
            clientId: client.id,
            clientNome: client.nome,
            stopId,
            produto: box.product,
            quantidade: 1,
            x: cx, y: cy, z: cz,
            w: pw, h: ph, d: pd,
            zone,
            zoneColor: ZONE_CONFIG[zone].color,
          });

          // Novos extreme points: faces do item recém-colocado (Y real)
          candidates.push(
            [cx + pw, cy,      cz     ],
            [cx,      cy + ph, cz     ],
            [cx,      cy,      cz + pd],
          );

          // Deduplicate e prune out-of-bounds
          const seen = new Set<string>();
          candidates = candidates.filter(([px, py, pz]) => {
            if (px >= vW || py >= vH || pz >= vD) return false;
            const key = `${px},${py},${pz}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

          placed = true;
          break pointLoop;
        }
      }

      if (!placed) {
        unfitBoxes.push({
          name: box.name,
          dims: box.dims,
          weight: box.weight,
          product: box.product,
          stopId,
          client,
        });
      }
    }
  }

  // ── Phase 2: Fallback Pass (Encaixe Extra sem LIFO) ──
  // Para qualquer item que tenha ficado de fora (unfit), tentamos colocá-lo desconsiderando LIFO
  // para preencher qualquer espaço residual e maximizar o aproveitamento real do baú.
  const finalUnfit: string[] = [];

  for (const box of unfitBoxes) {
    if (maxKg > 0 && totalWeightPacked + box.weight > maxKg) {
      finalUnfit.push(box.name);
      continue;
    }

    let placed = false;
    const boxRotations = getBoxRotations(box.product, mode);

    // Tentamos as rotações permitidas
    rotLoop: for (const rot of boxRotations) {
      const [d0, d1, d2] = box.dims;
      const all = [d0, d1, d2];
      const pw = all[rot[0]]!;
      const ph = all[rot[1]]!;
      const pd = all[rot[2]]!;

      // Geramos candidatos XZ baseados em todas as bordas (iniciais, finais, reversas) dos itens já colocados
      const candidateX = new Set<number>([0]);
      const candidateZ = new Set<number>([0]);
      for (const p of packed) {
        if (p.x < vW) candidateX.add(p.x);
        if (p.x + p.w < vW) candidateX.add(p.x + p.w);
        if (p.x - pw >= 0) candidateX.add(p.x - pw);

        if (p.z < vD) candidateZ.add(p.z);
        if (p.z + p.d < vD) candidateZ.add(p.z + p.d);
        if (p.z - pd >= 0) candidateZ.add(p.z - pd);
      }

      const cxList = Array.from(candidateX).filter(cx => cx + pw <= vW);
      const czList = Array.from(candidateZ).filter(cz => cz + pd <= vD);

      const xzList: [number, number][] = [];
      for (const cx of cxList) {
        for (const cz of czList) {
          xzList.push([cx, cz]);
        }
      }

      // Prioriza Z crescente (fundo para porta) para preencher buracos profundos primeiro,
      // depois X crescente para ordenação uniforme.
      xzList.sort((a, b) => {
        if (a[1] !== b[1]) return a[1] - b[1];
        return a[0] - b[0];
      });

      for (const [cx, cz] of xzList) {
        // No fallback, podemos violar LIFO para encaixar itens, mas NUNCA permitimos
        // que itens de paradas posteriores (stopId > 1) bloqueiem a zona da PORTA (cz >= vD * 0.67).
        if (box.stopId > 1 && cz >= vD * 0.67) continue;

        // Gravity drop
        const cy = getDropY(cx, cz, pw, pd, packed);

        // ① Limites de altura
        if (cy + ph > vH) continue;

        // ② Colisão 3D
        let collision = false;
        for (const item of packed) {
          if (intersects3D(cx, cy, cz, pw, ph, pd, item.x, item.y, item.z, item.w, item.h, item.d)) {
            collision = true;
            break;
          }
        }
        if (collision) continue;

        // ③ Suporte mínimo
        if (!hasSufficientSupport(cx, cy, cz, pw, pd, packed)) continue;

        // ✅ Encaixe efetuado com sucesso!
        const zone = resolveZone(cz, vD);
        totalVolumePacked += pw * ph * pd;
        totalWeightPacked += box.weight;

        packed.push({
          id: box.name,
          clientId: box.client.id,
          clientNome: box.client.nome,
          stopId: box.stopId,
          produto: box.product,
          quantidade: 1,
          x: cx, y: cy, z: cz,
          w: pw, h: ph, d: pd,
          zone,
          zoneColor: ZONE_CONFIG[zone].color,
        });

        placed = true;
        break rotLoop;
      }
    }

    if (!placed) {
      finalUnfit.push(box.name);
    }
  }

  const occupancy = vehicleVolume > 0 ? (totalVolumePacked / vehicleVolume) * 100 : 0;
  const weightLimitExceeded = maxKg > 0 && totalWeightPacked > maxKg;

  return {
    packed,
    unfit: finalUnfit,
    occupancy,
    totalVolumePacked,
    vehicleVolume,
    totalWeightPacked,
    weightLimitExceeded,
  };
}
