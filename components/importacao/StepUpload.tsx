"use client";

import * as React from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { Upload, FileSpreadsheet, X, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Entidade = "clientes" | "produtos" | "veiculos";
export type Separador = "," | ";" | "\t" | "auto";

export interface ParsedFile {
  colunas: string[];
  linhas: Record<string, string>[];
  nomeArquivo: string;
  totalLinhas: number;
}

interface StepUploadProps {
  onParsed: (data: ParsedFile, entidade: Entidade) => void;
}

const ENTIDADES = [
  { value: "clientes" as Entidade, label: "Clientes", desc: "Nome, endereço, coordenadas" },
  { value: "produtos" as Entidade, label: "Produtos", desc: "SKU, dimensões, peso" },
  { value: "veiculos" as Entidade, label: "Veículos", desc: "Dimensões úteis, capacidade" },
];

const SEPARADORES = [
  { value: "auto" as Separador, label: "Detectar automaticamente" },
  { value: "," as Separador, label: "Vírgula  ( , ) — padrão internacional" },
  { value: ";" as Separador, label: "Ponto e vírgula  ( ; ) — Excel PT-BR" },
  { value: "\t" as Separador, label: "Tab  ( ⇥ ) — exportações ERP" },
];

// Templates de download
const TEMPLATES: Record<Entidade, { header: string[]; exemplo: string[] }> = {
  clientes: {
    header: ["codigo_erp", "nome", "endereco", "lat", "lng"],
    exemplo: ["CLI001", "Loja Central", "Av. Paulista, 1000", "-23.55", "-46.63"],
  },
  produtos: {
    header: ["sku", "descricao", "comprimento_cm", "largura_cm", "altura_cm", "peso_kg"],
    exemplo: ["COL-D33", "Colchão Casal D33", "188", "138", "30", "25"],
  },
  veiculos: {
    header: ["descricao", "comprimento_cm", "largura_cm", "altura_cm", "capacidade_kg"],
    exemplo: ["VUC Médio", "600", "220", "220", "3500"],
  },
};

function downloadTemplate(entidade: Entidade) {
  const t = TEMPLATES[entidade];
  const csvContent = [t.header.join(";"), t.exemplo.join(";")].join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `template_${entidade}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function detectSeparador(text: string): Separador {
  const firstLine = text.split("\n")[0] || "";
  const counts = {
    ",": (firstLine.match(/,/g) || []).length,
    ";": (firstLine.match(/;/g) || []).length,
    "\t": (firstLine.match(/\t/g) || []).length,
  };
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return (best[1] > 0 ? best[0] : ",") as Separador;
}

export function StepUpload({ onParsed }: StepUploadProps) {
  const [entidade, setEntidade] = React.useState<Entidade>("clientes");
  const [separador, setSeparador] = React.useState<Separador>("auto");
  const [isDragging, setIsDragging] = React.useState(false);
  const [arquivo, setArquivo] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<ParsedFile | null>(null);
  const [erro, setErro] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const parseFile = React.useCallback(
    (file: File, sep: Separador) => {
      setErro(null);
      const ext = file.name.split(".").pop()?.toLowerCase();

      if (ext === "xlsx" || ext === "xls") {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array" });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const json: string[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
            if (json.length < 2) { setErro("Arquivo vazio ou sem dados."); return; }
            const colunas = json[0].map(String);
            const linhas = json.slice(1).map((row) =>
              colunas.reduce((acc, col, i) => ({ ...acc, [col]: String(row[i] ?? "") }), {} as Record<string, string>)
            );
            const parsed = { colunas, linhas, nomeArquivo: file.name, totalLinhas: linhas.length };
            setPreview(parsed);
          } catch {
            setErro("Erro ao ler arquivo Excel.");
          }
        };
        reader.readAsArrayBuffer(file);
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          const text = e.target?.result as string;
          const delimitador = sep === "auto" ? detectSeparador(text) : sep;
          const result = Papa.parse(text, {
            header: true,
            delimiter: delimitador,
            skipEmptyLines: true,
          }) as Papa.ParseResult<Record<string, string>>;
          if (result.errors.length > 0 && result.data.length === 0) {
            setErro("Erro ao parsear CSV: " + result.errors[0].message);
            return;
          }
          const colunas = result.meta.fields ?? [];
          const parsed = { colunas, linhas: result.data as Record<string, string>[], nomeArquivo: file.name, totalLinhas: result.data.length };
          setPreview(parsed);
        };
        reader.readAsText(file, "UTF-8");
      }
    },
    []
  );

  const handleFile = (file: File) => {
    setArquivo(file);
    setPreview(null);
    parseFile(file, separador);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleSeparadorChange = (newSep: Separador) => {
    setSeparador(newSep);
    if (arquivo) parseFile(arquivo, newSep);
  };

  const handleAdvance = () => {
    if (preview) onParsed(preview, entidade);
  };

  return (
    <div className="space-y-6">
      {/* Seleção de entidade */}
      <div>
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-3">
          O que você quer importar?
        </p>
        <div className="grid grid-cols-3 gap-3">
          {ENTIDADES.map((e) => (
            <button
              key={e.value}
              onClick={() => setEntidade(e.value)}
              className={cn(
                "rounded-xl border-2 p-4 text-left transition-all",
                entidade === e.value
                  ? "border-orange-500 bg-orange-50 dark:bg-orange-950/30"
                  : "border-zinc-200 dark:border-zinc-700 hover:border-zinc-300"
              )}
            >
              <p className={cn("font-semibold text-sm", entidade === e.value ? "text-orange-600" : "text-zinc-700 dark:text-zinc-300")}>
                {e.label}
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">{e.desc}</p>
            </button>
          ))}
        </div>
        <button
          onClick={() => downloadTemplate(entidade)}
          className="mt-2 text-xs text-orange-600 hover:underline flex items-center gap-1"
        >
          ↓ Baixar template de exemplo para {ENTIDADES.find(e => e.value === entidade)?.label}
        </button>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !arquivo && inputRef.current?.click()}
        className={cn(
          "relative rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-all",
          isDragging
            ? "border-orange-500 bg-orange-50 dark:bg-orange-950/20 scale-[1.01]"
            : arquivo
            ? "border-green-400 bg-green-50 dark:bg-green-950/20 cursor-default"
            : "border-zinc-300 dark:border-zinc-600 hover:border-orange-400 hover:bg-orange-50/30 dark:hover:bg-orange-950/10"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
        {arquivo ? (
          <div className="flex items-center justify-center gap-3">
            <FileSpreadsheet className="size-8 text-green-500" />
            <div className="text-left">
              <p className="font-semibold text-zinc-800 dark:text-zinc-200">{arquivo.name}</p>
              <p className="text-sm text-zinc-500">{preview ? `${preview.totalLinhas} linhas detectadas` : "Parseando..."}</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setArquivo(null); setPreview(null); }}
              className="ml-4 p-1 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700"
            >
              <X className="size-4 text-zinc-500" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="p-4 rounded-full bg-orange-100 dark:bg-orange-900/30">
              <Upload className="size-7 text-orange-500" />
            </div>
            <div>
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                Arraste o arquivo aqui ou clique para selecionar
              </p>
              <p className="text-sm text-zinc-500 mt-1">Suporta CSV e Excel (.xlsx)</p>
            </div>
          </div>
        )}
      </div>

      {erro && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {erro}
        </div>
      )}

      {/* Configurações de CSV */}
      {arquivo && arquivo.name.endsWith(".csv") && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
          <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
            Separador CSV:
          </span>
          <div className="relative flex-1 max-w-xs">
            <select
              value={separador}
              onChange={(e) => handleSeparadorChange(e.target.value as Separador)}
              className="w-full appearance-none rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2 pr-8 text-sm text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {SEPARADORES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-zinc-400" />
          </div>
        </div>
      )}

      {/* Preview das primeiras linhas */}
      {preview && preview.colunas.length > 0 && (
        <div>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400 mb-2">
            Prévia do arquivo — primeiras {Math.min(3, preview.linhas.length)} linhas:
          </p>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-700">
            <table className="text-xs w-full">
              <thead className="bg-zinc-50 dark:bg-zinc-800">
                <tr>
                  {preview.colunas.map((col) => (
                    <th key={col} className="px-3 py-2 text-left font-semibold text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {preview.linhas.slice(0, 3).map((row, i) => (
                  <tr key={i} className="bg-white dark:bg-zinc-900">
                    {preview.colunas.map((col) => (
                      <td key={col} className="px-3 py-2 text-zinc-700 dark:text-zinc-300 whitespace-nowrap max-w-[150px] truncate">
                        {row[col] || <span className="text-zinc-300">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            Total: <strong>{preview.totalLinhas}</strong> linhas •{" "}
            <strong>{preview.colunas.length}</strong> colunas
          </p>
        </div>
      )}

      {/* Botão avançar */}
      <div className="flex justify-end pt-2">
        <Button
          onClick={handleAdvance}
          disabled={!preview || preview.totalLinhas === 0}
          className="bg-orange-600 hover:bg-orange-700 text-white px-8"
        >
          Próximo: Mapear Colunas →
        </Button>
      </div>
    </div>
  );
}
