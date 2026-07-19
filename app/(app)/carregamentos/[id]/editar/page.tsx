import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { CarregamentoEditor } from "@/components/workspace/CarregamentoEditor";

export default async function EditarCarregamentoPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const id = resolvedParams.id;

  return (
    <Suspense fallback={
      <div className="flex h-[80vh] w-full flex-col items-center justify-center text-zinc-500 gap-3">
        <Loader2 className="animate-spin text-primary/50 size-8" />
        <span className="text-sm font-medium">Carregando roteirização inteligente dos pedidos...</span>
      </div>
    }>
      <CarregamentoEditor initialCarregamentoId={id} />
    </Suspense>
  );
}
