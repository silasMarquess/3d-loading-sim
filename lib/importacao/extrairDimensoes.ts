/**
 * Extrai dimensões (C × L × A) embutidas na descrição de produtos.
 *
 * Suporta formatos como:
 *  - "BASE BOX 0,79 X 1,98 X 0,25"   → conforme ordem configurada
 *  - "COLCHAO 1.38 x 1.88 x 0.30"    → 138 × 188 × 30 cm (metros com ponto)
 *  - "ESTANTE 80 X 40 X 180"          → 80 × 40 × 180 cm  (já em cm)
 *  - "SOFA 2,20X0,90X1,10"            → (sem espaço)
 */

/**
 * Ordem das dimensões na string de origem.
 * Cada letra representa: C=Comprimento, L=Largura, A=Altura
 * Exemplo: "L×A×C" significa que o 1º número é Largura, 2º é Altura, 3º é Comprimento.
 */
export type OrdemDimensoes =
  | "C×L×A"  // padrão internacional
  | "L×A×C"  // colchões BR (largura × comprimento × altura)
  | "L×C×A"
  | "C×A×L"
  | "A×L×C"
  | "A×C×L";

export const ORDENS_DIMENSOES: { value: OrdemDimensoes; label: string; exemplo: string }[] = [
  { value: "C×L×A", label: "Comp × Larg × Alt",  exemplo: "Padrão — ex: 198 × 138 × 30" },
  { value: "L×A×C", label: "Larg × Alt × Comp",  exemplo: "Colchões BR — ex: 0,79 × 0,25 × 1,98" },
  { value: "L×C×A", label: "Larg × Comp × Alt",  exemplo: "ex: 138 × 198 × 30" },
  { value: "C×A×L", label: "Comp × Alt × Larg",  exemplo: "ex: 198 × 30 × 138" },
  { value: "A×L×C", label: "Alt × Larg × Comp",  exemplo: "ex: 30 × 138 × 198" },
  { value: "A×C×L", label: "Alt × Comp × Larg",  exemplo: "ex: 30 × 198 × 138" },
];

// Índices de [comprimento, largura, altura] para cada ordem
// índice 0=1ª posição, 1=2ª posição, 2=3ª posição do match
const ORDEM_INDICES: Record<OrdemDimensoes, { c: number; l: number; a: number }> = {
  "C×L×A": { c: 0, l: 1, a: 2 },
  "L×A×C": { c: 2, l: 0, a: 1 },
  "L×C×A": { c: 1, l: 0, a: 2 },
  "C×A×L": { c: 0, l: 2, a: 1 },
  "A×L×C": { c: 2, l: 1, a: 0 },
  "A×C×L": { c: 1, l: 2, a: 0 },
};

export interface DimensoesExtraidas {
  comprimentoUtil: number;
  larguraUtil: number;
  alturaUtil: number;
  /** Texto do match encontrado dentro da descrição */
  matchOriginal: string;
  /** Se os valores foram convertidos de metros para cm */
  convertidoDeMm: boolean;
  /** Valores brutos antes do reordenamento (para debug/auditoria) */
  rawValues: [number, number, number];
  /** Ordem usada */
  ordem: OrdemDimensoes;
}

// Regex: captura padrões N[,.]N × N[,.]N × N[,.]N
// Aceita X, x, ×, POR, por como separadores
const REGEX_DIMENSOES =
  /(\d{1,4}[,.]?\d{0,4})\s*(?:[xX×]|[Pp][Oo][Rr])\s*(\d{1,4}[,.]?\d{0,4})\s*(?:[xX×]|[Pp][Oo][Rr])\s*(\d{1,4}[,.]?\d{0,4})/;

function parseNum(s: string): number {
  return parseFloat(s.replace(",", "."));
}

function aoCm(v: number): number {
  if (v > 0 && v < 10) return Math.round(v * 100);
  return Math.round(v);
}

export function extrairDimensoes(
  descricao: string,
  ordem: OrdemDimensoes = "C×L×A"
): DimensoesExtraidas | null {
  if (!descricao) return null;

  const match = descricao.match(REGEX_DIMENSOES);
  if (!match) return null;

  const raw: [number, number, number] = [
    parseNum(match[1]),
    parseNum(match[2]),
    parseNum(match[3]),
  ];
  const convertido = raw.some((v) => v > 0 && v < 10);
  const cm = raw.map(aoCm) as [number, number, number];

  const idx = ORDEM_INDICES[ordem];
  const comp = cm[idx.c];
  const larg = cm[idx.l];
  const alt  = cm[idx.a];

  if (comp <= 0 || larg <= 0 || alt <= 0) return null;

  return {
    comprimentoUtil: comp,
    larguraUtil: larg,
    alturaUtil: alt,
    matchOriginal: match[0],
    convertidoDeMm: convertido,
    rawValues: raw,
    ordem,
  };
}

/**
 * Formata dimensões extraídas para exibição
 */
export function formatarDimensoes(d: DimensoesExtraidas): string {
  return `${d.comprimentoUtil} × ${d.larguraUtil} × ${d.alturaUtil} cm`;
}

/**
 * Processa uma amostra de descrições e retorna estatísticas de detecção
 */
export function analisarAmostra(
  descricoes: string[],
  ordem: OrdemDimensoes = "C×L×A"
): {
  total: number;
  extraidos: number;
  taxa: number;
  exemplos: { descricao: string; resultado: DimensoesExtraidas }[];
} {
  const resultados = descricoes
    .map((d) => ({ descricao: d, resultado: extrairDimensoes(d, ordem) }))
    .filter(
      (r): r is { descricao: string; resultado: DimensoesExtraidas } =>
        r.resultado !== null
    );

  return {
    total: descricoes.length,
    extraidos: resultados.length,
    taxa: descricoes.length > 0 ? (resultados.length / descricoes.length) * 100 : 0,
    exemplos: resultados.slice(0, 5),
  };
}
