"use client";

import * as React from "react";
import { CheckCircle2, AlertTriangle, XCircle, ChevronLeft, ChevronRight, Sparkles, Pencil, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Entidade, ParsedFile } from "./StepUpload";
import type { Mapeamento, UnidadeDimensao, UnidadePeso, OrdemDimensoes } from "./StepDePara";
import { extrairDimensoes } from "@/lib/importacao/extrairDimensoes";

export type StatusLinha = "valida" | "aviso" | "erro";

export interface LinhaValidada {
  rowIndex: number;
  dados: Record<string, string>;
  status: StatusLinha;
  problemas: string[];
  editado?: boolean;
}

const CAMPOS_OBRIGATORIOS: Record<Entidade, string[]> = {
  clientes: ["nome"],
  produtos: ["descricao", "comprimentoUtil", "larguraUtil", "alturaUtil", "pesoKg"],
  veiculos: ["descricao", "comprimentoUtil", "larguraUtil", "alturaUtil"],
};

const CAMPOS_NUMERICOS: Record<Entidade, string[]> = {
  clientes: ["lat", "lng"],
  produtos: ["comprimentoUtil", "larguraUtil", "alturaUtil", "pesoKg"],
  veiculos: ["comprimentoUtil", "larguraUtil", "alturaUtil", "capacidadeKg"],
};

const LABELS: Record<string, Record<string, string>> = {
  clientes: { nome: "Nome", codigoErp: "Cód. ERP", endereco: "Endereço", lat: "Latitude", lng: "Longitude" },
  produtos: { descricao: "Descrição", sku: "SKU", comprimentoUtil: "Comp. (cm)", larguraUtil: "Larg. (cm)", alturaUtil: "Alt. (cm)", pesoKg: "Peso (kg)" },
  veiculos: { descricao: "Descrição", comprimentoUtil: "Comp. (cm)", larguraUtil: "Larg. (cm)", alturaUtil: "Alt. (cm)", capacidadeKg: "Cap. (kg)" },
};

const CAMPOS_DIMENSAO = ["comprimentoUtil", "larguraUtil", "alturaUtil"];
const CAMPOS_PESO = ["pesoKg", "capacidadeKg"];
const FATOR_DIMENSAO: Record<UnidadeDimensao, number> = { cm: 1, m: 100, mm: 0.1 };
const FATOR_PESO: Record<UnidadePeso, number> = { kg: 1, g: 0.001, t: 1000 };

function aplicarConversao(valor: string, fator: number): string {
  if (!valor) return valor;
  const num = parseFloat(valor.replace(",", "."));
  if (isNaN(num)) return valor;
  return String(Math.round(num * fator * 1000) / 1000);
}

// ─── Valida UM único set de dados (reutilizado para edição inline) ───────────
function validarDados(
  dados: Record<string, string>,
  entidade: Entidade
): { problemas: string[]; avisos: string[]; status: StatusLinha } {
  const obrigatorios = CAMPOS_OBRIGATORIOS[entidade];
  const numericos = CAMPOS_NUMERICOS[entidade];
  const problemas: string[] = [];
  const avisos: string[] = [];

  for (const campo of obrigatorios) {
    if (!dados[campo]) {
      problemas.push(`"${LABELS[entidade]?.[campo] ?? campo}" está vazio`);
    }
  }

  for (const campo of numericos) {
    if (dados[campo] !== undefined && dados[campo] !== "") {
      const num = parseFloat(dados[campo].replace(",", "."));
      if (isNaN(num)) {
        problemas.push(`"${LABELS[entidade]?.[campo] ?? campo}" não é um número: "${dados[campo]}"`);
      } else if (num <= 0 && obrigatorios.includes(campo)) {
        problemas.push(`"${LABELS[entidade]?.[campo] ?? campo}" deve ser > 0`);
      }
    }
  }

  if (entidade === "clientes" && !dados.codigoErp) {
    avisos.push("Sem Código ERP — re-importações podem criar duplicatas");
  }
  if (entidade === "produtos" && !dados.sku) {
    avisos.push("Sem SKU — re-importações podem criar duplicatas");
  }

  const status: StatusLinha =
    problemas.length > 0 ? "erro" : avisos.length > 0 ? "aviso" : "valida";

  return { problemas, avisos, status };
}

// ─── Processa todas as linhas do arquivo ──────────────────────────────────────
function validarLinhas(
  linhas: Record<string, string>[],
  mapeamento: Mapeamento,
  entidade: Entidade,
  extrairDimensoesDaDescricao?: boolean,
  ordemDimensoes: OrdemDimensoes = "C×L×A",
  unidadeDimensao: UnidadeDimensao = "cm",
  unidadePeso: UnidadePeso = "kg"
): LinhaValidada[] {
  return linhas.map((linha, i) => {
    const dados: Record<string, string> = {};

    // Aplica o mapeamento De Para
    for (const [campoSistema, colunaArquivo] of Object.entries(mapeamento)) {
      if (colunaArquivo) {
        dados[campoSistema] = linha[colunaArquivo]?.trim() ?? "";
      }
    }

    // Extração de dimensões da descrição
    // ATENÇÃO: os valores já saem em cm do extrator (aoCm interno) — NÃO aplicar fator de unidade neles
    const camposExtraidos = new Set<string>();
    if (entidade === "produtos" && extrairDimensoesDaDescricao && dados.descricao) {
      const dim = extrairDimensoes(dados.descricao, ordemDimensoes);
      if (dim) {
        if (!dados.comprimentoUtil) { dados.comprimentoUtil = String(dim.comprimentoUtil); camposExtraidos.add("comprimentoUtil"); }
        if (!dados.larguraUtil)     { dados.larguraUtil     = String(dim.larguraUtil);     camposExtraidos.add("larguraUtil"); }
        if (!dados.alturaUtil)      { dados.alturaUtil      = String(dim.alturaUtil);      camposExtraidos.add("alturaUtil"); }
      } else {
        const faltaDim = !dados.comprimentoUtil || !dados.larguraUtil || !dados.alturaUtil;
        if (faltaDim) {
          const { problemas, avisos } = validarDados(dados, entidade);
          return {
            rowIndex: i + 2,
            dados,
            status: "erro",
            problemas: [
              `Não foi possível extrair dimensões da descrição: "${dados.descricao.slice(0, 60)}…"`,
              ...problemas,
              ...avisos,
            ],
          };
        }
      }
    }

    // Conversão de unidades — pula campos já preenchidos pelo extrator (eles chegam em cm)
    const fatorDim = FATOR_DIMENSAO[unidadeDimensao];
    const fatorPeso = FATOR_PESO[unidadePeso];
    for (const campo of CAMPOS_DIMENSAO) {
      if (dados[campo] && !camposExtraidos.has(campo)) dados[campo] = aplicarConversao(dados[campo], fatorDim);
    }
    if (entidade === "produtos") {
      for (const campo of CAMPOS_PESO) {
        if (dados[campo]) dados[campo] = aplicarConversao(dados[campo], fatorPeso);
      }
    }

    const { problemas, avisos, status } = validarDados(dados, entidade);
    return {
      rowIndex: i + 2,
      dados,
      status,
      problemas: [...problemas, ...avisos],
    };
  });
}

const STATUS_CONFIG = {
  valida: { icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50/50 dark:bg-green-950/10", border: "border-green-200 dark:border-green-800", label: "Válida" },
  aviso: { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50/50 dark:bg-amber-950/10", border: "border-amber-200 dark:border-amber-800", label: "Aviso" },
  erro: { icon: XCircle, color: "text-red-500", bg: "bg-red-50/50 dark:bg-red-950/10", border: "border-red-200 dark:border-red-800", label: "Erro" },
};

interface StepValidacaoProps {
  parsedFile: ParsedFile;
  entidade: Entidade;
  mapeamento: Mapeamento;
  extrairDimensoesDaDescricao?: boolean;
  ordemDimensoes?: OrdemDimensoes;
  unidadeDimensao?: UnidadeDimensao;
  unidadePeso?: UnidadePeso;
  onNext: (linhasValidas: LinhaValidada[]) => void;
  onBack: () => void;
}

const PAGE_SIZE = 10;

// Campos de auditoria de dimensões (mostrados quando extração está ativa)
const CAMPOS_AUDIT_DIM = ["comprimentoUtil", "larguraUtil", "alturaUtil"];

export function StepValidacao({
  parsedFile,
  entidade,
  mapeamento,
  extrairDimensoesDaDescricao,
  ordemDimensoes = "C×L×A",
  unidadeDimensao = "cm",
  unidadePeso = "kg",
  onNext,
  onBack,
}: StepValidacaoProps) {
  // Estado mutável para edição inline
  const [linhasMutaveis, setLinhasMutaveis] = React.useState<LinhaValidada[]>([]);
  const [editingCell, setEditingCell] = React.useState<{ rowIndex: number; campo: string } | null>(null);
  const [editValue, setEditValue] = React.useState("");
  // Guard: evita double-commit (onKeyDown Enter + onBlur disparam juntos)
  const committingRef = React.useRef(false);

  // Gera validação base
  const linhasBase = React.useMemo(
    () => validarLinhas(
      parsedFile.linhas, mapeamento, entidade,
      extrairDimensoesDaDescricao, ordemDimensoes, unidadeDimensao, unidadePeso
    ),
    [parsedFile.linhas, mapeamento, entidade, extrairDimensoesDaDescricao, ordemDimensoes, unidadeDimensao, unidadePeso]
  );

  // Sincroniza estado mutável quando a base muda
  React.useEffect(() => {
    setLinhasMutaveis(linhasBase);
    setEditingCell(null);
  }, [linhasBase]);

  // ─── Edição inline ─────────────────────────────────────────────────────────
  const startEdit = (rowIndex: number, campo: string, valorAtual: string) => {
    committingRef.current = false; // reset guard ao abrir novo campo
    setEditingCell({ rowIndex, campo });
    setEditValue(valorAtual);
  };

  const commitEdit = (rowIndex: number, campo: string, novoValor: string) => {
    if (committingRef.current) return; // evita double-commit
    committingRef.current = true;

    setLinhasMutaveis((prev) =>
      prev.map((linha) => {
        if (linha.rowIndex !== rowIndex) return linha;
        const novosDados = { ...linha.dados, [campo]: novoValor.trim() };
        const { problemas, avisos, status } = validarDados(novosDados, entidade);
        return {
          rowIndex: linha.rowIndex,
          dados: novosDados,
          status,
          problemas: [...problemas, ...avisos],
          editado: true,
        };
      })
    );
    setEditingCell(null);
  };

  // cancelEdit seta o guard para que o onBlur subsequente não cometa
  const cancelEdit = () => {
    committingRef.current = true;
    setEditingCell(null);
  };

  const resetLinha = (rowIndex: number) => {
    const original = linhasBase.find((l) => l.rowIndex === rowIndex);
    if (!original) return;
    setLinhasMutaveis((prev) =>
      prev.map((l) => (l.rowIndex === rowIndex ? { ...original, editado: false } : l))
    );
  };

  // ─── Filtro e paginação ───────────────────────────────────────────────────
  const [filtro, setFiltro] = React.useState<StatusLinha | "todos">("todos");
  const [pagina, setPagina] = React.useState(1);

  const contagens = React.useMemo(() => ({
    valida: linhasMutaveis.filter((l) => l.status === "valida").length,
    aviso: linhasMutaveis.filter((l) => l.status === "aviso").length,
    erro: linhasMutaveis.filter((l) => l.status === "erro").length,
  }), [linhasMutaveis]);

  const linhasFiltradas = filtro === "todos"
    ? linhasMutaveis
    : linhasMutaveis.filter((l) => l.status === filtro);
  const totalPaginas = Math.ceil(linhasFiltradas.length / PAGE_SIZE);
  const linhasPagina = linhasFiltradas.slice((pagina - 1) * PAGE_SIZE, pagina * PAGE_SIZE);

  const linhasValidas = linhasMutaveis.filter((l) => l.status !== "erro");
  const todasInvalidas = linhasValidas.length === 0;
  const totalEditadas = linhasMutaveis.filter((l) => l.editado).length;

  // Colunas a mostrar na tabela
  const mostrarAuditDim = entidade === "produtos" && extrairDimensoesDaDescricao;
  const camposVisiveis = React.useMemo(() => {
    const mapeados = Object.entries(mapeamento)
      .filter(([, col]) => Boolean(col))
      .map(([campo]) => campo);

    if (mostrarAuditDim) {
      // Prioridade: descricao + colunas de dimensão para auditoria
      const base = ["descricao", ...CAMPOS_AUDIT_DIM, "pesoKg"].filter((c) => mapeados.includes(c) || CAMPOS_AUDIT_DIM.includes(c));
      return [...new Set(base)].slice(0, 6);
    }
    return mapeados.slice(0, 5);
  }, [mapeamento, mostrarAuditDim]);

  const camposNumericos = CAMPOS_NUMERICOS[entidade];

  return (
    <div className="space-y-6">
      {/* Resumo por status */}
      <div className="grid grid-cols-3 gap-3">
        {(["valida", "aviso", "erro"] as StatusLinha[]).map((status) => {
          const cfg = STATUS_CONFIG[status];
          const Icon = cfg.icon;
          return (
            <button
              key={status}
              onClick={() => { setFiltro(filtro === status ? "todos" : status); setPagina(1); }}
              className={cn(
                "rounded-xl border p-4 text-left transition-all hover:shadow-sm",
                filtro === status ? `${cfg.border} ${cfg.bg}` : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-300"
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={cn("size-4", cfg.color)} />
                <span className={cn("text-xs font-semibold uppercase tracking-wide", cfg.color)}>{cfg.label}</span>
              </div>
              <p className="text-2xl font-bold text-zinc-800 dark:text-zinc-200">{contagens[status]}</p>
              <p className="text-xs text-zinc-500">linhas</p>
            </button>
          );
        })}
      </div>

      {/* Alerta editadas */}
      {totalEditadas > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
          <Pencil className="size-3.5 text-blue-500 shrink-0" />
          <p className="text-xs text-blue-700 dark:text-blue-300">
            <strong>{totalEditadas}</strong> linha(s) editadas manualmente.
            Clique em <RotateCcw className="size-3 inline" /> para reverter individualmente.
          </p>
        </div>
      )}

      {/* Alerta dimensões extraídas */}
      {mostrarAuditDim && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800">
          <Sparkles className="size-3.5 text-purple-500 shrink-0" />
          <p className="text-xs text-purple-700 dark:text-purple-300">
            Ordem <strong>{ordemDimensoes}</strong> — verifique as colunas Comp/Larg/Alt abaixo.
            Clique em qualquer célula para corrigir manualmente.
          </p>
        </div>
      )}

      {/* Nenhuma linha importável */}
      {todasInvalidas && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
          <XCircle className="size-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-700 dark:text-red-400">Nenhuma linha pode ser importada</p>
            <p className="text-sm text-red-600 dark:text-red-300 mt-1">
              Todas as linhas têm erros nos campos obrigatórios. Edite as células diretamente na tabela ou corrija o arquivo.
            </p>
          </div>
        </div>
      )}

      {/* Tabela */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            {filtro === "todos"
              ? `Todas as ${linhasMutaveis.length} linhas`
              : `${linhasFiltradas.length} linhas com status "${STATUS_CONFIG[filtro].label}"`}
          </p>
          <div className="flex items-center gap-3">
            {filtro !== "todos" && (
              <button onClick={() => { setFiltro("todos"); setPagina(1); }} className="text-xs text-orange-600 hover:underline">
                Mostrar todas
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
          <table className="text-xs w-full">
            <thead className="bg-zinc-50 dark:bg-zinc-800">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-zinc-500 w-14">Linha</th>
                <th className="px-3 py-2 text-left font-semibold text-zinc-500 w-20">Status</th>
                {camposVisiveis.map((campo) => (
                  <th
                    key={campo}
                    className={cn(
                      "px-3 py-2 text-left font-semibold whitespace-nowrap",
                      mostrarAuditDim && CAMPOS_AUDIT_DIM.includes(campo)
                        ? "text-purple-500 dark:text-purple-400"
                        : "text-zinc-500"
                    )}
                  >
                    <span className="flex items-center gap-1">
                      {mostrarAuditDim && CAMPOS_AUDIT_DIM.includes(campo) && (
                        <Sparkles className="size-3" />
                      )}
                      {LABELS[entidade]?.[campo] ?? campo}
                    </span>
                  </th>
                ))}
                <th className="px-3 py-2 text-left font-semibold text-zinc-500">Observação</th>
                <th className="px-3 py-2 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {linhasPagina.map((linha) => {
                const cfg = STATUS_CONFIG[linha.status];
                const Icon = cfg.icon;
                return (
                  <tr
                    key={linha.rowIndex}
                    className={cn(
                      "transition-colors group",
                      cfg.bg,
                      linha.editado && "ring-1 ring-inset ring-blue-300 dark:ring-blue-700"
                    )}
                  >
                    {/* Nº da linha */}
                    <td className="px-3 py-1.5">
                      <span className="font-mono text-zinc-400">{linha.rowIndex}</span>
                      {linha.editado && (
                        <span className="ml-1 text-[9px] font-bold text-blue-500 bg-blue-100 dark:bg-blue-900/50 px-1 rounded">
                          editado
                        </span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-1">
                        <Icon className={cn("size-3.5 shrink-0", cfg.color)} />
                        <span className={cn("font-medium", cfg.color)}>{cfg.label}</span>
                      </div>
                    </td>

                    {/* Células editáveis */}
                    {camposVisiveis.map((campo) => {
                      const isEditing = editingCell?.rowIndex === linha.rowIndex && editingCell?.campo === campo;
                      const valor = linha.dados[campo] ?? "";
                      const isDimAudit = mostrarAuditDim && CAMPOS_AUDIT_DIM.includes(campo);
                      const isNumerico = camposNumericos.includes(campo);

                      if (isEditing) {
                        return (
                          <td key={campo} className="px-1 py-1">
                            <input
                              autoFocus
                              defaultValue={editValue}
                              onBlur={(e) => commitEdit(linha.rowIndex, campo, e.currentTarget.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  commitEdit(linha.rowIndex, campo, e.currentTarget.value);
                                }
                                if (e.key === "Escape") {
                                  e.preventDefault();
                                  cancelEdit();
                                }
                              }}
                              className="w-full min-w-[80px] rounded border border-blue-400 bg-white dark:bg-zinc-800 px-2 py-1 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
                              placeholder={isNumerico ? "número" : "valor"}
                            />
                          </td>
                        );
                      }

                      return (
                        <td
                          key={campo}
                          onClick={() => startEdit(linha.rowIndex, campo, valor)}
                          className={cn(
                            "px-3 py-1.5 cursor-pointer group/cell relative",
                            "hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors",
                            isDimAudit && valor ? "text-purple-700 dark:text-purple-300 font-semibold" : "text-zinc-700 dark:text-zinc-300"
                          )}
                          title="Clique para editar"
                        >
                          <span className="flex items-center gap-1 max-w-[120px] truncate">
                            {valor || <span className="text-zinc-300 font-normal">—</span>}
                            <Pencil className="size-2.5 text-zinc-300 group-hover/cell:text-blue-400 transition-colors shrink-0 ml-auto" />
                          </span>
                        </td>
                      );
                    })}

                    {/* Observação */}
                    <td className="px-3 py-1.5 text-zinc-500 max-w-[200px]">
                      {linha.problemas.length > 0 ? (
                        <span className={cfg.color} title={linha.problemas.join("\n")}>
                          {linha.problemas[0]}
                          {linha.problemas.length > 1 && (
                            <span className="ml-1 text-zinc-400">(+{linha.problemas.length - 1})</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-green-500">OK</span>
                      )}
                    </td>

                    {/* Reverter edição */}
                    <td className="px-2 py-1.5">
                      {linha.editado && (
                        <button
                          onClick={() => resetLinha(linha.rowIndex)}
                          title="Reverter edições desta linha"
                          className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        >
                          <RotateCcw className="size-3.5 text-zinc-400 hover:text-zinc-600" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        {totalPaginas > 1 && (
          <div className="flex items-center justify-between mt-3">
            <p className="text-xs text-zinc-500">Página {pagina} de {totalPaginas}</p>
            <div className="flex gap-1">
              <button
                onClick={() => setPagina((p) => Math.max(p - 1, 1))}
                disabled={pagina === 1}
                className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                onClick={() => setPagina((p) => Math.min(p + 1, totalPaginas))}
                disabled={pagina === totalPaginas}
                className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Resumo de o que será importado */}
      {!todasInvalidas && contagens.erro > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
          <AlertTriangle className="size-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            <strong>{contagens.erro}</strong> linhas com erro serão ignoradas.{" "}
            <strong>{linhasValidas.length}</strong> linhas
            {contagens.aviso > 0 ? ` (incluindo ${contagens.aviso} com avisos) ` : " "}
            serão importadas.
          </p>
        </div>
      )}

      {/* Navegação */}
      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack}>
          ← Voltar ao De Para
        </Button>
        <Button
          onClick={() => onNext(linhasValidas)}
          disabled={todasInvalidas}
          className="bg-orange-600 hover:bg-orange-700 text-white px-8"
        >
          Próximo: Confirmar e Importar →
        </Button>
      </div>
    </div>
  );
}
