"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils";
import { StepUpload, type Entidade, type ParsedFile } from "@/components/importacao/StepUpload";
import { StepDePara, type Mapeamento, type UnidadeDimensao, type UnidadePeso, type OrdemDimensoes } from "@/components/importacao/StepDePara";
import { StepValidacao, type LinhaValidada } from "@/components/importacao/StepValidacao";
import { StepConfirmacao } from "@/components/importacao/StepConfirmacao";

const STEPS = [
  { id: 1, label: "Upload", desc: "Selecionar arquivo" },
  { id: 2, label: "De Para", desc: "Mapear colunas" },
  { id: 3, label: "Validação", desc: "Revisar dados" },
  { id: 4, label: "Importar", desc: "Confirmar" },
];

export default function ImportacaoPage() {
  const searchParams = useSearchParams();
  const entidadeParam = searchParams.get("entidade") as Entidade | null;

  const [step, setStep] = React.useState(1);
  const [parsedFile, setParsedFile] = React.useState<ParsedFile | null>(null);
  const [entidade, setEntidade] = React.useState<Entidade>(entidadeParam ?? "clientes");
  const [mapeamento, setMapeamento] = React.useState<Mapeamento>({});
  const [linhasValidas, setLinhasValidas] = React.useState<LinhaValidada[]>([]);
  const [extrairDimensoesDaDescricao, setExtrairDimensoesDaDescricao] = React.useState(false);
  const [ordemDimensoes, setOrdemDimensoes] = React.useState<OrdemDimensoes>("C×L×A");
  const [unidadeDimensao, setUnidadeDimensao] = React.useState<UnidadeDimensao>("cm");
  const [unidadePeso, setUnidadePeso] = React.useState<UnidadePeso>("kg");

  const handleParsed = (data: ParsedFile, ent: Entidade) => {
    setParsedFile(data);
    setEntidade(ent);
    setMapeamento({});
    setExtrairDimensoesDaDescricao(false);
    setOrdemDimensoes("C×L×A");
    setUnidadeDimensao("cm");
    setUnidadePeso("kg");
    setStep(2);
  };

  const handleDeParaNext = () => setStep(3);

  const handleValidacaoNext = (validas: LinhaValidada[]) => {
    setLinhasValidas(validas);
    setStep(4);
  };

  const handleRestart = () => {
    setParsedFile(null);
    setMapeamento({});
    setLinhasValidas([]);
    setExtrairDimensoesDaDescricao(false);
    setOrdemDimensoes("C×L×A");
    setUnidadeDimensao("cm");
    setUnidadePeso("kg");
    setStep(1);
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-900/30 text-orange-600">
            <FileSpreadsheet className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              Importação de Dados
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Importe clientes, produtos e veículos via planilha CSV ou Excel
            </p>
          </div>
        </div>

        {/* Stepper */}
        <div className="relative">
          {/* Linha de conexão */}
          <div className="absolute top-5 left-0 right-0 h-0.5 bg-zinc-200 dark:bg-zinc-700 mx-[calc(12.5%+8px)]" />
          <div
            className="absolute top-5 left-0 h-0.5 bg-orange-500 transition-all duration-500 mx-[calc(12.5%+8px)]"
            style={{ right: `calc(${(4 - step) * 25}% + 8px)` }}
          />

          <div className="relative flex justify-between">
            {STEPS.map((s) => {
              const isCompleted = s.id < step;
              const isActive = s.id === step;
              return (
                <div key={s.id} className="flex flex-col items-center gap-2 flex-1">
                  <div className={cn(
                    "z-10 flex size-10 items-center justify-center rounded-full border-2 font-bold text-sm transition-all duration-300",
                    isCompleted
                      ? "border-orange-500 bg-orange-500 text-white"
                      : isActive
                      ? "border-orange-500 bg-white dark:bg-zinc-900 text-orange-600 shadow-[0_0_0_4px_rgba(234,88,12,0.15)]"
                      : "border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-zinc-400"
                  )}>
                    {isCompleted ? "✓" : s.id}
                  </div>
                  <div className="text-center">
                    <p className={cn(
                      "text-xs font-semibold",
                      isActive ? "text-orange-600" : isCompleted ? "text-zinc-600 dark:text-zinc-400" : "text-zinc-400"
                    )}>
                      {s.label}
                    </p>
                    <p className="text-[10px] text-zinc-400 hidden sm:block">{s.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card do step atual */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-sm p-6 md:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {STEPS[step - 1].label}
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {STEPS[step - 1].desc}
            </p>
          </div>

          {step === 1 && (
            <StepUpload onParsed={handleParsed} />
          )}

          {step === 2 && parsedFile && (
            <StepDePara
              parsedFile={parsedFile}
              entidade={entidade}
              mapeamento={mapeamento}
              onMapeamentoChange={setMapeamento}
              extrairDimensoesDaDescricao={extrairDimensoesDaDescricao}
              onExtrairDimensoesChange={setExtrairDimensoesDaDescricao}
              ordemDimensoes={ordemDimensoes}
              onOrdemDimensoesChange={setOrdemDimensoes}
              unidadeDimensao={unidadeDimensao}
              onUnidadeDimensaoChange={setUnidadeDimensao}
              unidadePeso={unidadePeso}
              onUnidadePesoChange={setUnidadePeso}
              onNext={handleDeParaNext}
              onBack={() => setStep(1)}
            />
          )}

          {step === 3 && parsedFile && (
            <StepValidacao
              parsedFile={parsedFile}
              entidade={entidade}
              mapeamento={mapeamento}
              extrairDimensoesDaDescricao={extrairDimensoesDaDescricao}
              ordemDimensoes={ordemDimensoes}
              unidadeDimensao={unidadeDimensao}
              unidadePeso={unidadePeso}
              onNext={handleValidacaoNext}
              onBack={() => setStep(2)}
            />
          )}

          {step === 4 && (
            <StepConfirmacao
              entidade={entidade}
              linhasValidas={linhasValidas}
              mapeamento={mapeamento}
              onBack={() => setStep(3)}
              onRestart={handleRestart}
            />
          )}
        </div>
      </div>
    </div>
  );
}
