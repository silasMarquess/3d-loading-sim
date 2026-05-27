"use client";

import * as React from "react";
import {
  CheckCircle2,
  Upload,
  AlertTriangle,
  XCircle,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Entidade } from "./StepUpload";
import type { Mapeamento } from "./StepDePara";
import type { LinhaValidada } from "./StepValidacao";

interface ResultadoImportacao {
  inserted: number;
  updated: number;
  errors: { row: number; message: string }[];
  total: number;
}

interface StepConfirmacaoProps {
  entidade: Entidade;
  linhasValidas: LinhaValidada[];
  mapeamento: Mapeamento;
  onBack: () => void;
  onRestart: () => void;
}

const ENTIDADE_LABELS: Record<Entidade, string> = {
  clientes: "Clientes",
  produtos: "Produtos",
  veiculos: "Veículos",
};

export function StepConfirmacao({
  entidade,
  linhasValidas,
  mapeamento,
  onBack,
  onRestart,
}: StepConfirmacaoProps) {
  const [loading, setLoading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [resultado, setResultado] = React.useState<ResultadoImportacao | null>(null);
  const [erro, setErro] = React.useState<string | null>(null);

  const linhasComAviso = linhasValidas.filter((l) => l.status === "aviso");
  const linhasOk = linhasValidas.filter((l) => l.status === "valida");

  const handleImportar = async () => {
    setLoading(true);
    setErro(null);
    setProgress(10);

    // Simula progresso visual enquanto a API processa
    const timer = setInterval(() => {
      setProgress((p) => Math.min(p + 15, 85));
    }, 300);

    try {
      // Envia l.dados diretamente — já contém as chaves do sistema (comprimentoUtil, larguraUtil etc.)
      // com mapeamento, extração de dimensões e conversão de unidades já aplicados pelo frontend
      const linhasParaEnviar = linhasValidas.map((l) => l.dados);

      const res = await fetch("/api/importacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entidade,
          linhas: linhasParaEnviar,
        }),
      });

      clearInterval(timer);
      setProgress(100);

      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Erro desconhecido na importação");
      } else {
        setResultado(data);
      }
    } catch (err) {
      clearInterval(timer);
      setErro("Falha ao conectar com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  // ── Resultado ──────────────────────────────────────────────────────────────
  if (resultado) {
    const sucesso = resultado.inserted + resultado.updated;
    const hasErrors = resultado.errors.length > 0;
    return (
      <div className="space-y-6">
        {/* Banner de resultado */}
        <div className={cn(
          "rounded-2xl border p-6 text-center",
          hasErrors
            ? "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20"
            : "border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20"
        )}>
          <div className="flex justify-center mb-3">
            {hasErrors ? (
              <AlertTriangle className="size-12 text-amber-500" />
            ) : (
              <CheckCircle2 className="size-12 text-green-500" />
            )}
          </div>
          <h3 className="text-xl font-bold text-zinc-800 dark:text-zinc-200">
            {hasErrors ? "Importação concluída com ressalvas" : "Importação concluída com sucesso!"}
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {ENTIDADE_LABELS[entidade]} importados para o sistema
          </p>
        </div>

        {/* Contadores */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/10 p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{resultado.inserted}</p>
            <p className="text-xs text-zinc-500 mt-1">Novos registros</p>
          </div>
          <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/10 p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{resultado.updated}</p>
            <p className="text-xs text-zinc-500 mt-1">Atualizados</p>
          </div>
          <div className={cn(
            "rounded-xl border p-4 text-center",
            resultado.errors.length > 0
              ? "border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/10"
              : "border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
          )}>
            <p className={cn("text-2xl font-bold", resultado.errors.length > 0 ? "text-red-500" : "text-zinc-400")}>
              {resultado.errors.length}
            </p>
            <p className="text-xs text-zinc-500 mt-1">Com erro</p>
          </div>
        </div>

        {/* Erros detalhados */}
        {resultado.errors.length > 0 && (
          <div className="rounded-xl border border-red-200 dark:border-red-800 overflow-hidden">
            <div className="bg-red-50 dark:bg-red-950/20 px-4 py-2 border-b border-red-200 dark:border-red-800">
              <p className="text-sm font-semibold text-red-700 dark:text-red-400 flex items-center gap-2">
                <XCircle className="size-4" />
                Linhas com erro
              </p>
            </div>
            <div className="divide-y divide-red-100 dark:divide-red-900/30 max-h-48 overflow-y-auto">
              {resultado.errors.map((e) => (
                <div key={e.row} className="px-4 py-2 flex gap-3 text-sm">
                  <span className="font-mono text-zinc-400 shrink-0">Linha {e.row}</span>
                  <span className="text-red-600 dark:text-red-400">{e.message}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ações */}
        <div className="flex justify-between pt-2">
          <Button variant="outline" onClick={onRestart}>
            <RefreshCw className="size-4 mr-2" />
            Nova importação
          </Button>
          <Button
            onClick={() => window.location.href = `/cadastros/${entidade}`}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            Ver {ENTIDADE_LABELS[entidade]}
            <ArrowRight className="size-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  // ── Confirmação ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Resumo final */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 p-6 space-y-4">
        <h3 className="font-semibold text-zinc-800 dark:text-zinc-200">Resumo da importação</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">Entidade</p>
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">{ENTIDADE_LABELS[entidade]}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">Total a importar</p>
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">{linhasValidas.length} linhas</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">Linhas válidas</p>
            <p className="font-semibold text-green-600">{linhasOk.length}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-zinc-500 uppercase tracking-wide">Linhas com aviso</p>
            <p className="font-semibold text-amber-500">{linhasComAviso.length}</p>
          </div>
        </div>
      </div>

      {/* Aviso de avisos */}
      {linhasComAviso.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
          <AlertTriangle className="size-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-300">
            <strong>{linhasComAviso.length}</strong> linhas serão importadas com avisos (ex: sem código ERP, sem coordenadas).
            Isso não impede a importação, mas pode gerar duplicatas em futuras re-importações.
          </p>
        </div>
      )}

      {/* Progress bar (durante importação) */}
      {loading && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-zinc-500">
            <span>Importando registros...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-orange-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {erro && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
          <XCircle className="size-4 text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>
        </div>
      )}

      {/* Navegação */}
      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack} disabled={loading}>
          ← Voltar à Validação
        </Button>
        <Button
          onClick={handleImportar}
          disabled={loading}
          className="bg-orange-600 hover:bg-orange-700 text-white px-8"
        >
          {loading ? (
            <>
              <RefreshCw className="size-4 mr-2 animate-spin" />
              Importando...
            </>
          ) : (
            <>
              <Upload className="size-4 mr-2" />
              Confirmar e Importar {linhasValidas.length} registros
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
