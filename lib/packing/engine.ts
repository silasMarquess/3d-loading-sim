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

// ─── Options de Empacotamento ──────────────────────────────────────────────────

export interface PackingWeights {
  cy_ph: number;
  pw: number;
  cz: number;
}

export interface PackingOptions {
  shuffleItems?: boolean;
  weights?: PackingWeights;
}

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

function parseDim(v: string | number | null | undefined): number {
  if (!v) return 0;
  const str = String(v).replace(',', '.');
  let val = Number(str) || 0;
  
  // Trata dados legados do ERP: se a dimensão for menor que 10 e tiver ponto decimal,
  // assumimos que está em metros (ex: 1.88, 0.17) e convertemos para cm.
  if (val > 0 && val < 10 && str.includes('.')) {
    val = val * 100;
  }
  return Math.round(val);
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
const MIN_SUPPORT_RATIO = 0.60; // 60% — garante que colchões e móveis não fiquem caindo pelas beiradas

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

/**
 * Calcula uma pontuação (score) para a posição de um item.
 * Usa heurísticas de gravidade, encosto (paredes e outros itens) e LIFO.
 * Quanto MAIOR o score, MELHOR o encaixe.
 */
function calculatePlacementScore(
  boxName: string,
  isColchaoFlag: boolean,
  cx: number, cy: number, cz: number,
  pw: number, ph: number, pd: number,
  vW: number, vD: number,
  placeNearDoor: boolean,
  packed: PackedItem[],
  weights: PackingWeights
): number {
  let score = 0;
  
  // 1. Z-Position (Wall Building & LIFO)
  if (placeNearDoor) {
    score += cz * weights.cz;
  } else {
    score -= cz * weights.cz;
  }

  // 2. Gravidade e Altura (Y e ph)
  score -= (cy + ph) * weights.cy_ph;
  
  // 3. Alinhamento Longitudinal (W vs D)
  score -= pw * weights.pw;
  
  // Tie-breaker para encostar na esquerda
  score -= cx * 1;

  // 3. Bônus de Área de Contato (Paredes e Chão)
  let contactArea = 0;
  if (cy === 0) contactArea += pw * pd; // Chão
  if (cx === 0) contactArea += ph * pd; // Parede esquerda
  if (cx + pw >= vW) contactArea += ph * pd; // Parede direita
  if (cz === 0 && !placeNearDoor) contactArea += pw * ph; // Parede do fundo
  if (cz + pd >= vD && placeNearDoor) contactArea += pw * ph; // Porta

  // Bônus gigante se for colchão E estiver encostado nas paredes laterais do baú
  if (isColchaoFlag && (cx === 0 || cx + pw >= vW)) {
    // Isso incentiva que o colchão forme as paredes estruturais do carregamento
    contactArea += (ph * pd) * 10; 
  }

  // 4. Bônus de Contato com Outros Itens
  const kitInstanceId = boxName.split('__vol')[0];
  let kitClusteringBonus = 0;

  for (const item of packed) {
    let touches = false;
    // Contato Topo/Base
    if (Math.abs(item.y + item.h - cy) <= 0.5 || Math.abs(cy + ph - item.y) <= 0.5) {
      const xO = Math.max(0, Math.min(cx + pw, item.x + item.w) - Math.max(cx, item.x));
      const zO = Math.max(0, Math.min(cz + pd, item.z + item.d) - Math.max(cz, item.z));
      if (xO > 0 && zO > 0) { contactArea += xO * zO; touches = true; }
    }
    // Contato Lado a Lado (X)
    if (Math.abs(item.x + item.w - cx) <= 0.5 || Math.abs(cx + pw - item.x) <= 0.5) {
      const yO = Math.max(0, Math.min(cy + ph, item.y + item.h) - Math.max(cy, item.y));
      const zO = Math.max(0, Math.min(cz + pd, item.z + item.d) - Math.max(cz, item.z));
      if (yO > 0 && zO > 0) { contactArea += yO * zO; touches = true; }
    }
    // Contato Frente/Trás (Z)
    if (Math.abs(item.z + item.d - cz) <= 0.5 || Math.abs(cz + pd - item.z) <= 0.5) {
      const xO = Math.max(0, Math.min(cx + pw, item.x + item.w) - Math.max(cx, item.x));
      const yO = Math.max(0, Math.min(cy + ph, item.y + item.h) - Math.max(cy, item.y));
      if (xO > 0 && yO > 0) { contactArea += xO * yO; touches = true; }
    }

    // Enorme bônus para manter peças do mesmo kit coladas
    if (touches && boxName.includes('__vol') && item.id.startsWith(kitInstanceId)) {
      kitClusteringBonus += 100000;
    }
  }

  // Peso final da área de contato (cada 100cm² = 1 ponto, para não eclipsar a gravidade)
  score += contactArea * 0.1;
  score += kitClusteringBonus;

  return score;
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

function isColchao(descricao: string): boolean {
  if (!descricao) return false;
  const desc = descricao.toLowerCase();
  return desc.includes("colch") || desc.includes("conjunto") || desc.includes("box") || desc.includes("cabeceira");
}

/**
 * Retorna as rotações permitidas para um produto.
 * Todas permitidas por padrão para otimização máxima.
 */
function getBoxRotations(product: Product): [number, number, number][] {
  if (isColchao(product.descricao)) {
    // Restringe colchões de ficarem deitados (onde H = índice 1 seria o eixo Y)
    // Isso força o colchão a viajar de pé, otimizando footprint e protegendo a espuma.
    return ALL_ROTATIONS.filter(rot => rot[1] !== 1);
  }
  return ALL_ROTATIONS;
}

/**
 * Gera a lista completa de candidatos XZ para um dado (pw, pd),
 * construindo a grade de todas as fronteiras X e Z dos itens já colocados.
 * Inclui também o ponto de origem (0,0).
 * Todos os candidatos resultantes cabem dentro dos limites do baú.
 */
function buildCandidateGrid(
  packed: PackedItem[],
  pw: number, pd: number,
  vW: number, vD: number
): [number, number][] {
  const xs = new Set<number>([0]);
  const zs = new Set<number>([0]);

  // Bordas do veículo para garantir empacotamento rente às paredes
  if (vW - pw >= 0) xs.add(vW - pw);
  if (vD - pd >= 0) zs.add(vD - pd);

  for (const p of packed) {
    // Borda inicial e borda final de cada item como candidato X
    xs.add(p.x);
    xs.add(p.x + p.w);
    // Borda recuada para encaixe adjacente (item → lado esquerdo de p)
    if (p.x - pw >= 0) xs.add(p.x - pw);

    // Borda inicial e borda final de cada item como candidato Z
    zs.add(p.z);
    zs.add(p.z + p.d);
    // Borda recuada
    if (p.z - pd >= 0) zs.add(p.z - pd);
  }

  const result: [number, number][] = [];
  for (const cx of Array.from(xs)) {
    if (cx + pw > vW) continue;
    for (const cz of Array.from(zs)) {
      if (cz + pd > vD) continue;
      result.push([cx, cz]);
    }
  }
  return result;
}

/**
 * Verifica a restrição LIFO correta:
 * Um item de stopId "anterior" (próximo da porta, stopId menor) NÃO pode
 * ser colocado ATRÁS (menor Z) de um item de stopId "posterior" (fundo)
 * SE os dois items se sobrepõem no plano XZ E o novo item não está
 * totalmente acima do posterior (empilhado).
 *
 * Em outras palavras: para remover o item da parada anterior, não deve
 * ser preciso mover o item da parada posterior — o bloqueio é apenas
 * por sobreposição física real, não por coluna inteira.
 */
function hasLifoViolation(
  cx: number, cy: number, cz: number,
  pw: number, ph: number, pd: number,
  stopId: number,
  packed: PackedItem[]
): boolean {
  for (const item of packed) {
    // Itens da mesma parada não se bloqueiam em termos de LIFO
    if (item.stopId === stopId) continue;

    // LIFO Estrito por blocos (planos Z):
    // A carga de uma parada anterior (ex: Porta) deve criar um "muro" e não permite 
    // que uma carga posterior passe dele, garantindo separação visual e física da carga.
    if (item.stopId > stopId) {
      // O item já empacotado é do fundo (stopId maior). Eu sou da porta.
      // O item do fundo NÃO PODE estar na minha frente (meu cz deve ser maior ou igual).
      if (item.z + item.d > cz) return true;
    } else {
      // O item já empacotado é da porta (stopId menor). Eu sou do fundo.
      // Eu NÃO POSSO ser colocado na frente ou no mesmo nível de Z da traseira do item da porta.
      if (cz + pd > item.z) return true;
    }
  }
  return false;
}

// ─── Motor Principal ──────────────────────────────────────────────────────────

export function computePacking(
  vehicle: Vehicle,
  routeClients: ClientMapData[],
  clientItems: ClientItems,
  products: Product[],
  options?: PackingOptions
): PackingResult {
  const weights = options?.weights || { cy_ph: 1100, pw: 1010, cz: 1000 };
  const vW = parseDim(vehicle.larguraUtil);
  const vH = parseDim(vehicle.alturaUtil);
  const vD = parseDim(vehicle.comprimentoUtil);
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

  // ── Phase 1: LIFO-constrained packing ──
  // Mudança fundamental: Empacotar PRIMEIRO a Parada 1 (porta), depois a Parada 2 (fundo).
  // Isso garante que o cliente que precisa sair primeiro garanta seu espaço vital,
  // e o cliente do fundo só ocupe o que sobrar. (Com a heurística bidirecional de LIFO,
  // eles nunca se bloquearão).
  let currentStopId = 1;
  for (let i = 0; i < totalStops; i++) {
    const client = routeClients[i];
    
    // Ignora o depósito para não entrar na contagem de paradas
    if (client.id === "depot") continue;

    const items = clientItems[client.id] || [];
    
    // Ignora clientes sem itens para não incrementar o stopId prematuramente
    if (items.length === 0) continue;
    
    const stopId = currentStopId++; // 1-indexed; stopId=1 é descarregado primeiro (porta)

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
      
      const isKit = (product as any).isKit;
      const kitVolumesJson = (product as any).kitVolumesJson;

      for (let q = 0; q < item.quantidade; q++) {
        if (isKit && Array.isArray(kitVolumesJson) && kitVolumesJson.length > 0) {
          // Explode the kit into multiple boxes
          kitVolumesJson.forEach((vol: any, vIdx: number) => {
            boxes.push({
              name: `${product.id}__${client.id}__${stopId}__${q}__vol${vIdx}`,
              dims: [Math.max(1, parseDim(vol.larguraUtil)), Math.max(1, parseDim(vol.alturaUtil)), Math.max(1, parseDim(vol.comprimentoUtil))],
              weight: n(vol.pesoKg),
              product: { ...product, descricao: `${product.descricao} (${vol.descricao || `Vol ${vIdx + 1}`})` },
            });
          });
        } else {
          // Standard single-volume product
          const w = Math.max(1, parseDim(product.larguraUtil));
          const h = Math.max(1, parseDim(product.alturaUtil));
          const d = Math.max(1, parseDim(product.comprimentoUtil));
          const weight = n(product.pesoKg);
          
          boxes.push({
            name: `${product.id}__${client.id}__${stopId}__${q}`,
            dims: [w, h, d],
            weight,
            product,
          });
        }
      }
    }

    if (boxes.length === 0) continue;

    // Ordena itens: maior dimensão máxima primeiro (balanceia volume vs. proporção),
    // com volume como desempate — garante que itens grandes e "difíceis" entrem primeiro.
    boxes.sort((a, b) => {
      const maxA = Math.max(...a.dims);
      const maxB = Math.max(...b.dims);
      if (maxB !== maxA) return maxB - maxA;
      return (b.dims[0] * b.dims[1] * b.dims[2]) - (a.dims[0] * a.dims[1] * a.dims[2]);
    });

    if (options?.shuffleItems) {
      // Pequena mutação aleatória (swap random element to the front occasionally)
      for (let s = boxes.length - 1; s > 0; s--) {
        if (Math.random() < 0.2) { // 20% chance of swap
          const j = Math.floor(Math.random() * (s + 1));
          [boxes[s], boxes[j]] = [boxes[j], boxes[s]];
        }
      }
    }

    for (const box of boxes) {

      // ── Rule: Vehicle weight limit ──
      if (maxKg > 0 && totalWeightPacked + box.weight > maxKg) {
        unfitBoxes.push({
          name: box.name, dims: box.dims, weight: box.weight,
          product: box.product, stopId, client,
        });
        continue;
      }

      const boxRotations = getBoxRotations(box.product);

      // Estratégia LIFO: todas as paradas preferem colar no fundo da pilha atual (Z alto, em direção à porta).
      // Isso constrói o empacotamento da porta para o fundo de forma sequencial (Stop 1 -> Stop 2 -> Stop 3).
      // Ao final, o bloco inteiro será empurrado para o fundo do caminhão (Z=0).
      const placeNearDoor = true;

      let bestPlacement: { rot: number[], cx: number, cy: number, cz: number, score: number, pw: number, ph: number, pd: number } | null = null;

      // ── Tentamos cada rotação e, para cada uma, a grade completa de candidatos XZ ──
      for (const rot of boxRotations) {
        const [d0, d1, d2] = box.dims;
        const all = [d0, d1, d2];
        const pw = all[rot[0]]!;
        const ph = all[rot[1]]!;
        const pd = all[rot[2]]!;

        // Gera grade de candidatos XZ específica para este footprint (pw × pd)
        const xzList = buildCandidateGrid(packed, pw, pd, vW, vD);

        for (const [cx, cz] of xzList) {
          // ─── Gravity drop ───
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

          // ③ Suporte mínimo
          if (!hasSufficientSupport(cx, cy, cz, pw, pd, packed)) continue;

          // ④ LIFO: bloqueia somente se há sobreposição XZ real com item posterior
          //    E o novo item não está sobre o posterior (empilhado).
          if (hasLifoViolation(cx, cy, cz, pw, ph, pd, stopId, packed)) continue;

          // ✅ All constraints satisfied — Calcula Score Best-Fit
          const isColchaoFlag = isColchao(box.product.descricao);
          const score = calculatePlacementScore(box.name, isColchaoFlag, cx, cy, cz, pw, ph, pd, vW, vD, placeNearDoor, packed, weights);

          if (!bestPlacement || score > bestPlacement.score) {
            bestPlacement = { rot, cx, cy, cz, score, pw, ph, pd };
          }
        }
      }

      if (bestPlacement) {
        const { cx, cy, cz, pw, ph, pd } = bestPlacement;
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
      } else {
        unfitBoxes.push({
          name: box.name, dims: box.dims, weight: box.weight,
          product: box.product, stopId, client,
        });
      }
    }
  }

  // ── Phase 2: Fallback Pass (Encaixe Extra sem LIFO) ──
  // Para itens que ficaram de fora, tentamos colocá-los em qualquer espaço
  // residual, ignorando LIFO — mas sem bloquear a zona da PORTA para itens do fundo.
  const finalUnfit: string[] = [];

  for (const box of unfitBoxes) {
    if (maxKg > 0 && totalWeightPacked + box.weight > maxKg) {
      finalUnfit.push(box.name);
      continue;
    }

    let bestPlacement: { rot: number[], cx: number, cy: number, cz: number, score: number, pw: number, ph: number, pd: number } | null = null;
    const boxRotations = getBoxRotations(box.product);

    for (const rot of boxRotations) {
      const [d0, d1, d2] = box.dims;
      const all = [d0, d1, d2];
      const pw = all[rot[0]]!;
      const ph = all[rot[1]]!;
      const pd = all[rot[2]]!;

      // Grade completa de candidatos XZ para este footprint
      const xzList = buildCandidateGrid(packed, pw, pd, vW, vD);

      for (const [cx, cz] of xzList) {
        // Itens de paradas posteriores (fundo) NÃO entram na zona da PORTA
        if (box.stopId > 1 && cz >= vD * 0.67) continue;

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

        // ✅ Encaixe válido - Calcula Score
        // No fallback, placeNearDoor é falso para priorizar preencher buracos no fundo
        const isColchaoFlag = isColchao(box.product.descricao);
        const score = calculatePlacementScore(box.name, isColchaoFlag, cx, cy, cz, pw, ph, pd, vW, vD, false, packed, weights);

        if (!bestPlacement || score > bestPlacement.score) {
          bestPlacement = { rot, cx, cy, cz, score, pw, ph, pd };
        }
      }
    }

    if (bestPlacement) {
      const { cx, cy, cz, pw, ph, pd } = bestPlacement;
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
    } else {
      finalUnfit.push(box.name);
    }
  }

  // ── Phase 3: Z-Shift to Cab ──
  // O algoritmo LIFO construiu a carga "colada" na porta (Z alto).
  // Na vida real, a carga deve encostar no fundo do baú (cabine do motorista, Z=0)
  // para distribuição de peso. Deslizamos todo o bloco em Z até encostar no fundo.
  if (packed.length > 0) {
    let minZ = vD;
    for (const item of packed) {
      if (item.z < minZ) minZ = item.z;
    }
    if (minZ > 0) {
      for (const item of packed) {
        item.z -= minZ;
        const newZone = resolveZone(item.z, vD);
        item.zone = newZone;
        item.zoneColor = ZONE_CONFIG[newZone].color;
      }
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
