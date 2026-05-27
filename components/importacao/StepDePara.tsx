"use client";

import * as React from "react";
import { Zap, ChevronDown, AlertCircle, CheckCircle2, Sparkles, Eye, Ruler, Weight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Entidade, ParsedFile } from "./StepUpload";
import { analisarAmostra, formatarDimensoes, type OrdemDimensoes, ORDENS_DIMENSOES } from "@/lib/importacao/extrairDimensoes";

export type Mapeamento = Record<string, string>;
export type UnidadeDimensao = "cm" | "m" | "mm";
export type UnidadePeso = "kg" | "g" | "t";
export type { OrdemDimensoes };

interface CampoSistema {
  key: string;
  label: string;
  required: boolean;
  hint: string;
}

const CAMPOS_POR_ENTIDADE: Record<Entidade, CampoSistema[]> = {
  clientes: [
    { key: "nome", label: "Nome do Cliente", required: true, hint: "Razão social ou nome fantasia" },
    { key: "codigoErp", label: "Código ERP", required: false, hint: "Usado para evitar duplicatas" },
    { key: "endereco", label: "Endereço", required: false, hint: "Rua, número, cidade" },
    { key: "lat", label: "Latitude", required: false, hint: "Coordenada GPS" },
    { key: "lng", label: "Longitude", required: false, hint: "Coordenada GPS" },
  ],
  produtos: [
    { key: "descricao", label: "Descrição", required: true, hint: "Nome do produto (pode conter dimensões)" },
    { key: "sku", label: "SKU / Código", required: false, hint: "Usado para evitar duplicatas" },
    { key: "comprimentoUtil", label: "Comprimento (cm)", required: true, hint: "Dimensão em centímetros" },
    { key: "larguraUtil", label: "Largura (cm)", required: true, hint: "Dimensão em centímetros" },
    { key: "alturaUtil", label: "Altura (cm)", required: true, hint: "Dimensão em centímetros" },
    { key: "pesoKg", label: "Peso (kg)", required: true, hint: "Peso em quilogramas" },
  ],
  veiculos: [
    { key: "descricao", label: "Descrição / Nome", required: true, hint: "Ex: VUC Médio, Toco" },
    { key: "comprimentoUtil", label: "Comprimento Útil (cm)", required: true, hint: "Interior do baú em cm" },
    { key: "larguraUtil", label: "Largura Útil (cm)", required: true, hint: "Interior do baú em cm" },
    { key: "alturaUtil", label: "Altura Útil (cm)", required: true, hint: "Interior do baú em cm" },
    { key: "capacidadeKg", label: "Capacidade (kg)", required: false, hint: "Peso máximo suportado" },
  ],
};

// Campos de dimensão que ficam opcionais quando extrair da descrição está ativo
const CAMPOS_DIMENSAO_PRODUTO = ["comprimentoUtil", "larguraUtil", "alturaUtil"];

function autoDetect(campoKey: string, campoLabel: string, colunas: string[]): string {
  const normalize = (s: string) =>
    s.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");

  const keywords: Record<string, string[]> = {
    nome: ["nome", "name", "cliente", "razao", "fantasia"],
    codigoErp: ["codigo", "cod", "erp", "id", "code"],
    endereco: ["endereco", "address", "logradouro", "rua"],
    lat: ["lat", "latitude"],
    lng: ["lng", "lon", "longitude"],
    descricao: ["descricao", "desc", "produto", "item", "name"],
    sku: ["sku", "codigo", "cod", "ref", "code"],
    comprimentoUtil: ["comprimento", "comp", "length", "profundidade"],
    larguraUtil: ["largura", "larg", "width"],
    alturaUtil: ["altura", "alt", "height"],
    pesoKg: ["peso", "weight", "kg"],
    capacidadeKg: ["capacidade", "payload", "carga", "capac"],
  };

  const targets = keywords[campoKey] ?? [normalize(campoKey), normalize(campoLabel)];

  for (const coluna of colunas) {
    const norm = normalize(coluna);
    if (targets.some((t) => norm.includes(t) || t.includes(norm))) {
      return coluna;
    }
  }
  return "";
}

interface StepDeParaProps {
  parsedFile: ParsedFile;
  entidade: Entidade;
  mapeamento: Mapeamento;
  onMapeamentoChange: (m: Mapeamento) => void;
  extrairDimensoesDaDescricao: boolean;
  onExtrairDimensoesChange: (v: boolean) => void;
  ordemDimensoes: OrdemDimensoes;
  onOrdemDimensoesChange: (v: OrdemDimensoes) => void;
  unidadeDimensao: UnidadeDimensao;
  onUnidadeDimensaoChange: (v: UnidadeDimensao) => void;
  unidadePeso: UnidadePeso;
  onUnidadePesoChange: (v: UnidadePeso) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepDePara({
  parsedFile,
  entidade,
  mapeamento,
  onMapeamentoChange,
  extrairDimensoesDaDescricao,
  onExtrairDimensoesChange,
  ordemDimensoes,
  onOrdemDimensoesChange,
  unidadeDimensao,
  onUnidadeDimensaoChange,
  unidadePeso,
  onUnidadePesoChange,
  onNext,
  onBack,
}: StepDeParaProps) {
  const campos = CAMPOS_POR_ENTIDADE[entidade];
  const [mostrarPreview, setMostrarPreview] = React.useState(false);

  // Análise da amostra para o preview do extrator
  const analise = React.useMemo(() => {
    if (entidade !== "produtos" || !mapeamento.descricao) return null;
    const colunaDescricao = mapeamento.descricao;
    const amostras = parsedFile.linhas
      .slice(0, 50)
      .map((l) => l[colunaDescricao])
      .filter(Boolean);
    return analisarAmostra(amostras, ordemDimensoes);
  }, [entidade, mapeamento.descricao, parsedFile.linhas, ordemDimensoes]);

  const handleAutoDetect = () => {
    const detected: Mapeamento = {};
    for (const campo of campos) {
      detected[campo.key] = autoDetect(campo.key, campo.label, parsedFile.colunas);
    }
    onMapeamentoChange(detected);
  };

  // Quando extrair dimensões está ativo, remove a obrigatoriedade das dimensões no mapeamento
  const camposEfetivos = campos.map((c) => {
    if (entidade === "produtos" && extrairDimensoesDaDescricao && CAMPOS_DIMENSAO_PRODUTO.includes(c.key)) {
      return { ...c, required: false, hint: "Extraído da descrição automaticamente" };
    }
    return c;
  });

  const requiredMissing = camposEfetivos
    .filter((c) => c.required && !mapeamento[c.key])
    .map((c) => c.label);

  const mappedCount = Object.values(mapeamento).filter(Boolean).length;
  const descricaoMapeada = Boolean(mapeamento.descricao);

  return (
    <div className="space-y-6">
      {/* Header de contexto */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Arquivo: <strong className="text-zinc-700 dark:text-zinc-200">{parsedFile.nomeArquivo}</strong>
            {" — "}<strong>{parsedFile.totalLinhas}</strong> linhas,{" "}
            <strong>{parsedFile.colunas.length}</strong> colunas
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleAutoDetect}
          className="flex items-center gap-2 border-orange-300 text-orange-600 hover:bg-orange-50"
        >
          <Zap className="size-4" />
          Detectar automaticamente
        </Button>
      </div>

      {/* Progresso de mapeamento */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
        <div className="flex-1 bg-zinc-200 dark:bg-zinc-700 rounded-full h-2">
          <div
            className="bg-orange-500 h-2 rounded-full transition-all duration-500"
            style={{ width: `${(mappedCount / campos.length) * 100}%` }}
          />
        </div>
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
          {mappedCount}/{campos.length} mapeados
        </span>
      </div>

      {/* ─── PAINEL EXTRATOR DE DIMENSÕES (apenas para produtos) ─── */}
      {entidade === "produtos" && (
        <div className={cn(
          "rounded-xl border-2 p-4 transition-all",
          extrairDimensoesDaDescricao
            ? "border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/20"
            : "border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/30"
        )}>
          {/* Toggle */}
          <label className="flex items-start gap-3 cursor-pointer">
            <div className="relative mt-0.5">
              <input
                type="checkbox"
                checked={extrairDimensoesDaDescricao}
                onChange={(e) => {
                  onExtrairDimensoesChange(e.target.checked);
                  if (e.target.checked) setMostrarPreview(true);
                }}
                className="sr-only"
              />
              <div className={cn(
                "w-10 h-6 rounded-full transition-colors",
                extrairDimensoesDaDescricao ? "bg-purple-500" : "bg-zinc-300 dark:bg-zinc-600"
              )}>
                <div className={cn(
                  "absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform",
                  extrairDimensoesDaDescricao ? "translate-x-5" : "translate-x-1"
                )} />
              </div>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Sparkles className={cn("size-4", extrairDimensoesDaDescricao ? "text-purple-500" : "text-zinc-400")} />
                <span className={cn(
                  "font-semibold text-sm",
                  extrairDimensoesDaDescricao ? "text-purple-700 dark:text-purple-300" : "text-zinc-600 dark:text-zinc-400"
                )}>
                  Extrair dimensões da descrição automaticamente
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Detecta padrões como <code className="bg-zinc-100 dark:bg-zinc-800 px-1 rounded">BASE BOX 0,79 X 1,98 X 0,25</code>{" "}
                e converte automaticamente para cm
              </p>
            </div>
          </label>

          {/* Seletor de ordem das dimensões */}
          {extrairDimensoesDaDescricao && (
            <div className="mt-4 space-y-2 border-t border-purple-200 dark:border-purple-800 pt-4">
              <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                <span>🔢</span> Ordem das dimensões na descrição
              </p>
              <p className="text-[11px] text-zinc-500">
                Defina o que representa cada número extraído. Ex: em colchões BR geralmente é{" "}
                <strong>L × A × C</strong> (Largura × Comprimento × Altura).
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {ORDENS_DIMENSOES.map((op) => (
                  <button
                    key={op.value}
                    onClick={() => onOrdemDimensoesChange(op.value)}
                    className={cn(
                      "text-left rounded-lg border-2 px-3 py-2 transition-all",
                      ordemDimensoes === op.value
                        ? "border-purple-400 bg-purple-50 dark:bg-purple-950/30"
                        : "border-zinc-200 dark:border-zinc-700 hover:border-purple-300"
                    )}
                  >
                    <span className={cn(
                      "font-bold text-sm block",
                      ordemDimensoes === op.value ? "text-purple-700 dark:text-purple-300" : "text-zinc-700 dark:text-zinc-300"
                    )}>
                      {op.value}
                    </span>
                    <span className="text-[10px] text-zinc-400">{op.label}</span>
                  </button>
                ))}
              </div>
              {ordemDimensoes !== "C×L×A" && (
                <p className="text-xs text-purple-600 dark:text-purple-400">
                  ✓ {ORDENS_DIMENSOES.find(o => o.value === ordemDimensoes)?.exemplo}
                </p>
              )}
            </div>
          )}

          {/* Preview da extração */}
          {extrairDimensoesDaDescricao && descricaoMapeada && analise && (
            <div className="mt-4 space-y-3">
              {/* Taxa de sucesso */}
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-zinc-200 dark:bg-zinc-700 rounded-full h-2">
                  <div
                    className="bg-purple-500 h-2 rounded-full transition-all"
                    style={{ width: `${analise.taxa}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-purple-600 dark:text-purple-400 whitespace-nowrap">
                  {analise.extraidos}/{analise.total} detectados ({analise.taxa.toFixed(0)}%)
                </span>
              </div>

              {/* Botão ver exemplos */}
              <button
                onClick={() => setMostrarPreview((p) => !p)}
                className="flex items-center gap-1.5 text-xs text-purple-600 dark:text-purple-400 hover:underline"
              >
                <Eye className="size-3.5" />
                {mostrarPreview ? "Ocultar" : "Ver"} exemplos de extração
              </button>

              {/* Exemplos */}
              {mostrarPreview && analise.exemplos.length > 0 && (
                <div className="rounded-lg border border-purple-200 dark:border-purple-800 overflow-hidden">
                  <table className="text-xs w-full">
                    <thead className="bg-purple-50 dark:bg-purple-950/30">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-purple-700 dark:text-purple-300">Descrição original</th>
                        <th className="px-3 py-2 text-left font-semibold text-purple-700 dark:text-purple-300">Match</th>
                        <th className="px-3 py-2 text-left font-semibold text-purple-700 dark:text-purple-300">C × L × A</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-100 dark:divide-purple-900/30">
                      {analise.exemplos.map((ex, i) => (
                        <tr key={i} className="bg-white dark:bg-zinc-900">
                          <td className="px-3 py-2 text-zinc-600 dark:text-zinc-400 max-w-[220px] truncate">
                            {ex.descricao}
                          </td>
                          <td className="px-3 py-2 font-mono text-purple-600 dark:text-purple-400">
                            {ex.resultado.matchOriginal}
                          </td>
                          <td className="px-3 py-2 font-semibold text-green-600 dark:text-green-400">
                            {formatarDimensoes(ex.resultado)}
                            {ex.resultado.convertidoDeMm && (
                              <span className="ml-1 text-[9px] text-zinc-400">(m→cm)</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {analise.taxa < 50 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ Apenas {analise.taxa.toFixed(0)}% das descrições têm dimensões identificáveis.
                  Verifique se a coluna correta está mapeada em "Descrição".
                </p>
              )}
            </div>
          )}

          {extrairDimensoesDaDescricao && !descricaoMapeada && (
            <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
              ⚠️ Mapeie a coluna "Descrição" acima para ativar a extração.
            </p>
          )}

          {extrairDimensoesDaDescricao && (
            <p className="mt-3 text-xs text-purple-600 dark:text-purple-400 font-medium">
              ✓ Os campos Comprimento, Largura e Altura se tornam opcionais — serão preenchidos pela extração.
            </p>
          )}
        </div>
      )}

      {/* ─── PAINEL DE UNIDADES (produtos e veículos) ─── */}
      {(entidade === "produtos" || entidade === "veiculos") && (
        <div className={cn(
          "rounded-xl border-2 p-4 space-y-4 transition-all",
          (unidadeDimensao !== "cm" || (entidade === "produtos" && unidadePeso !== "kg"))
            ? "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/20"
            : "border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/30"
        )}>
          <div className="flex items-center gap-2 mb-1">
            <Ruler className={cn("size-4", unidadeDimensao !== "cm" ? "text-blue-500" : "text-zinc-400")} />
            <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
              Unidades de medida do arquivo
            </span>
            <span className="text-xs text-zinc-400">(padrão interno: cm e kg)</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Unidade de dimensão */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wide flex items-center gap-1.5">
                <Ruler className="size-3.5" />
                Dimensões (C × L × A)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["cm", "m", "mm"] as UnidadeDimensao[]).map((u) => {
                  const labels: Record<UnidadeDimensao, { short: string; hint: string }> = {
                    cm: { short: "cm", hint: "Centímetros — padrão" },
                    m:  { short: "m",  hint: "Metros → ×100" },
                    mm: { short: "mm", hint: "Milímetros → ÷10" },
                  };
                  return (
                    <button
                      key={u}
                      title={labels[u].hint}
                      onClick={() => onUnidadeDimensaoChange(u)}
                      className={cn(
                        "rounded-lg border-2 py-2 text-sm font-bold transition-all",
                        unidadeDimensao === u
                          ? u === "cm"
                            ? "border-green-400 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300"
                            : "border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                          : "border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:border-zinc-300"
                      )}
                    >
                      {labels[u].short}
                    </button>
                  );
                })}
              </div>
              {unidadeDimensao !== "cm" && (
                <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400">
                  <span className="font-mono bg-blue-100 dark:bg-blue-900/40 px-1.5 py-0.5 rounded">
                    {unidadeDimensao === "m" ? "ex: 1,98 m → 198 cm" : "ex: 1980 mm → 198 cm"}
                  </span>
                </div>
              )}
            </div>

            {/* Unidade de peso — apenas para produtos */}
            {entidade === "produtos" && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wide flex items-center gap-1.5">
                  <Weight className="size-3.5" />
                  Peso
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["kg", "g", "t"] as UnidadePeso[]).map((u) => {
                    const labels: Record<UnidadePeso, { short: string; hint: string }> = {
                      kg: { short: "kg", hint: "Quilogramas — padrão" },
                      g:  { short: "g",  hint: "Gramas → ÷1000" },
                      t:  { short: "t",  hint: "Toneladas → ×1000" },
                    };
                    return (
                      <button
                        key={u}
                        title={labels[u].hint}
                        onClick={() => onUnidadePesoChange(u)}
                        className={cn(
                          "rounded-lg border-2 py-2 text-sm font-bold transition-all",
                          unidadePeso === u
                            ? u === "kg"
                              ? "border-green-400 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300"
                              : "border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                            : "border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:border-zinc-300"
                        )}
                      >
                        {labels[u].short}
                      </button>
                    );
                  })}
                </div>
                {unidadePeso !== "kg" && (
                  <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400">
                    <span className="font-mono bg-blue-100 dark:bg-blue-900/40 px-1.5 py-0.5 rounded">
                      {unidadePeso === "g" ? "ex: 25000 g → 25 kg" : "ex: 0,025 t → 25 kg"}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Aviso de conversão ativa */}
          {(unidadeDimensao !== "cm" || (entidade === "produtos" && unidadePeso !== "kg")) && (
            <div className="flex items-start gap-2 mt-1 p-2.5 rounded-lg bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800">
              <span className="text-blue-500 text-sm shrink-0">↕</span>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                <strong>Conversão automática ativa:</strong>{" "}
                {unidadeDimensao !== "cm" && (
                  <span>dimensões em <strong>{unidadeDimensao}</strong> serão convertidas para <strong>cm</strong>. </span>
                )}
                {entidade === "produtos" && unidadePeso !== "kg" && (
                  <span>peso em <strong>{unidadePeso}</strong> será convertido para <strong>kg</strong>.</span>
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Grid de mapeamento */}
      <div className="space-y-2">
        <div className="grid grid-cols-[1fr_auto_1fr] gap-3 px-1 pb-1">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Campo do Sistema</p>
          <div />
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Coluna do Arquivo</p>
        </div>

        {camposEfetivos.map((campo) => {
          const selected = mapeamento[campo.key] || "";
          const isMapped = Boolean(selected);
          const isExtraido = entidade === "produtos" && extrairDimensoesDaDescricao && CAMPOS_DIMENSAO_PRODUTO.includes(campo.key);

          return (
            <div
              key={campo.key}
              className={cn(
                "grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-3 rounded-xl border transition-all",
                isExtraido
                  ? "border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-purple-950/10 opacity-70"
                  : isMapped
                  ? "border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/10"
                  : campo.required
                  ? "border-orange-200 dark:border-orange-900 bg-orange-50/30 dark:bg-orange-950/10"
                  : "border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900"
              )}
            >
              {/* Campo do sistema */}
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{campo.label}</span>
                  {campo.required && !isExtraido && (
                    <span className="text-[10px] font-bold text-orange-500 bg-orange-100 dark:bg-orange-900/40 px-1.5 py-0.5 rounded-full">
                      obrigatório
                    </span>
                  )}
                  {isExtraido && (
                    <span className="text-[10px] font-bold text-purple-500 bg-purple-100 dark:bg-purple-900/40 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                      <Sparkles className="size-2.5" /> extraído
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">{campo.hint}</p>
              </div>

              {/* Ícone de status */}
              <div className="flex flex-col items-center">
                {isExtraido ? (
                  <Sparkles className="size-5 text-purple-400" />
                ) : isMapped ? (
                  <CheckCircle2 className="size-5 text-green-500" />
                ) : (
                  <div className="size-5 rounded-full border-2 border-dashed border-zinc-300 dark:border-zinc-600" />
                )}
              </div>

              {/* Coluna do arquivo */}
              <div className="relative">
                {isExtraido ? (
                  <div className="w-full rounded-lg border border-purple-200 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/20 px-3 py-2 text-xs text-purple-500 dark:text-purple-400 italic">
                    Extraído da descrição →
                  </div>
                ) : (
                  <>
                    <select
                      value={selected}
                      onChange={(e) => onMapeamentoChange({ ...mapeamento, [campo.key]: e.target.value })}
                      className={cn(
                        "w-full appearance-none rounded-lg border px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all",
                        isMapped
                          ? "border-green-300 dark:border-green-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200"
                          : "border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-zinc-500"
                      )}
                    >
                      <option value="">— Não mapear —</option>
                      {parsedFile.colunas.map((col) => (
                        <option key={col} value={col}>{col}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-zinc-400" />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Aviso de campos obrigatórios faltando */}
      {requiredMissing.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
          <AlertCircle className="size-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Campos obrigatórios não mapeados:{" "}
            <strong>{requiredMissing.join(", ")}</strong>
          </p>
        </div>
      )}

      {/* Navegação */}
      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack}>
          ← Voltar
        </Button>
        <Button
          onClick={onNext}
          disabled={requiredMissing.length > 0}
          className="bg-orange-600 hover:bg-orange-700 text-white px-8"
        >
          Próximo: Validar Dados →
        </Button>
      </div>
    </div>
  );
}
