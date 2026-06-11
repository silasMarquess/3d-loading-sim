"use client"

import * as React from "react"
import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import type { SubmitHandler } from "react-hook-form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import {
  Box, Plus, Pencil, Trash, FileSpreadsheet,
  Search, X, SlidersHorizontal, Package,
  Tag, Scale, Ruler, Files
} from "lucide-react"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { getProducts, saveProduct, deleteProduct } from "@/lib/actions/products"

// ─── Schema ────────────────────────────────────────────────────────────────────
const productSchema = z.object({
  sku: z.string().optional(),
  descricao: z.string().min(1, "Descrição é obrigatória"),
  comprimentoUtil: z.coerce.number().optional().default(0),
  larguraUtil: z.coerce.number().optional().default(0),
  alturaUtil: z.coerce.number().optional().default(0),
  pesoKg: z.coerce.number().optional().default(0),
  isKit: z.boolean().default(false),
  kitVolumesJson: z.array(z.object({
    descricao: z.string().min(1, "Obrigatório"),
    comprimentoUtil: z.coerce.number().positive("Obrigatório"),
    larguraUtil: z.coerce.number().positive("Obrigatório"),
    alturaUtil: z.coerce.number().positive("Obrigatório"),
    pesoKg: z.coerce.number().positive("Obrigatório"),
  })).optional(),
}).superRefine((data, ctx) => {
  if (!data.isKit) {
    if (!data.comprimentoUtil) ctx.addIssue({ code: "custom", path: ["comprimentoUtil"], message: "Obrigatório" });
    if (!data.larguraUtil) ctx.addIssue({ code: "custom", path: ["larguraUtil"], message: "Obrigatório" });
    if (!data.alturaUtil) ctx.addIssue({ code: "custom", path: ["alturaUtil"], message: "Obrigatório" });
    if (!data.pesoKg) ctx.addIssue({ code: "custom", path: ["pesoKg"], message: "Obrigatório" });
  } else {
    if (!data.kitVolumesJson || data.kitVolumesJson.length === 0) {
      ctx.addIssue({ code: "custom", path: ["kitVolumesJson"], message: "Adicione pelo menos um volume" });
    }
  }
})
type ProductFormData = z.infer<typeof productSchema>

// ─── Tipos ─────────────────────────────────────────────────────────────────────
interface Product {
  id: string
  sku?: string | null
  descricao: string
  comprimentoUtil: string | number
  larguraUtil: string | number
  alturaUtil: string | number
  pesoKg: string | number
  isKit?: boolean
  kitVolumesJson?: any
}

interface Filtros {
  texto: string
  soComSku: boolean
  alturaMin: string
  alturaMax: string
  pesoMin: string
  pesoMax: string
}

const FILTROS_VAZIOS: Filtros = {
  texto: "", soComSku: false,
  alturaMin: "", alturaMax: "",
  pesoMin: "", pesoMax: "",
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
const n = (v: string | number) => Number(v)

// ─── Card totalizador ──────────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ComponentType<{ className?: string }>; label: string; value: string | number
  sub?: string; color: string
}) {
  return (
    <div className={cn(
      "rounded-2xl border border-zinc-300 dark:border-zinc-700 p-6 flex items-center gap-4 shadow",
      "bg-white dark:bg-zinc-900",
    )}>
      <div className={cn("rounded-xl p-4 shrink-0", color)}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-wide truncate">{label}</p>
        <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 leading-tight">{value}</p>
        {sub && <p className="text-xs text-zinc-400 truncate">{sub}</p>}
      </div>
    </div>
  )
}

// ─── Chip de filtro ativo ──────────────────────────────────────────────────────
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 text-xs px-3 py-1 font-medium">
      {label}
      <button onClick={onRemove} className="ml-1 hover:text-orange-900 dark:hover:text-orange-100">
        <X className="size-3" />
      </button>
    </span>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function ProdutosPage() {
  const router = useRouter()
  const [products, setProducts] = React.useState<Product[]>([])
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null)
  const [open, setOpen] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [filtros, setFiltros] = React.useState<Filtros>(FILTROS_VAZIOS)
  const [showFiltrosAvancados, setShowFiltrosAvancados] = React.useState(false)
  const itemsPerPage = 12

  React.useEffect(() => {
    getProducts().then((data) => setProducts(data as Product[]))
  }, [])

  // ─── Estatísticas ────────────────────────────────────────────────────────────
  const stats = React.useMemo(() => {
    const total = products.length
    const comSku = products.filter((p) => p.sku).length
    const semSku = total - comSku
    const pesoMedio = total > 0
      ? (products.reduce((acc, p) => acc + n(p.pesoKg), 0) / total).toFixed(1)
      : "0"
    const volumeMedio = total > 0
      ? (products.reduce((acc, p) =>
          acc + (n(p.comprimentoUtil) * n(p.larguraUtil) * n(p.alturaUtil)) / 1_000_000, 0
        ) / total).toFixed(3)
      : "0"
    return { total, comSku, semSku, pesoMedio, volumeMedio }
  }, [products])

  // ─── Filtro ──────────────────────────────────────────────────────────────────
  const filtered = React.useMemo(() => {
    const txt = filtros.texto.toLowerCase().trim()
    return products.filter((p) => {
      if (txt && !p.descricao.toLowerCase().includes(txt) && !(p.sku ?? "").toLowerCase().includes(txt))
        return false
      if (filtros.soComSku && !p.sku) return false
      if (filtros.alturaMin && n(p.alturaUtil) < Number(filtros.alturaMin)) return false
      if (filtros.alturaMax && n(p.alturaUtil) > Number(filtros.alturaMax)) return false
      if (filtros.pesoMin && n(p.pesoKg) < Number(filtros.pesoMin)) return false
      if (filtros.pesoMax && n(p.pesoKg) > Number(filtros.pesoMax)) return false
      return true
    })
  }, [products, filtros])

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage))
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)

  // Reset page when filter changes
  React.useEffect(() => { setCurrentPage(1) }, [filtros])

  // ─── Chips de filtros ativos ─────────────────────────────────────────────────
  const chips: { label: string; key: string }[] = []
  if (filtros.texto) chips.push({ label: `"${filtros.texto}"`, key: "texto" })
  if (filtros.soComSku) chips.push({ label: "Só com SKU", key: "soComSku" })
  if (filtros.alturaMin || filtros.alturaMax)
    chips.push({ label: `Altura: ${filtros.alturaMin || "0"}–${filtros.alturaMax || "∞"} cm`, key: "range_alt" })
  if (filtros.pesoMin || filtros.pesoMax)
    chips.push({ label: `Peso: ${filtros.pesoMin || "0"}–${filtros.pesoMax || "∞"} kg`, key: "range_peso" })

  const removeChip = (key: string) => {
    if (key === "texto") setFiltros((f) => ({ ...f, texto: "" }))
    else if (key === "soComSku") setFiltros((f) => ({ ...f, soComSku: false }))
    else if (key === "range_alt") setFiltros((f) => ({ ...f, alturaMin: "", alturaMax: "" }))
    else if (key === "range_peso") setFiltros((f) => ({ ...f, pesoMin: "", pesoMax: "" }))
  }

  const hasFilters = chips.length > 0

  // ─── Form ─────────────────────────────────────────────────────────────────────
  const { register, handleSubmit, reset, watch, control, formState: { errors } } = useForm<ProductFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(productSchema) as any,
  })

  const [isSaving, setIsSaving] = React.useState(false)

  const isKit = watch("isKit");
  const { fields, append, remove } = useFieldArray({
    control,
    name: "kitVolumesJson",
  });

  const onSubmit: SubmitHandler<ProductFormData> = async (data) => {
    setIsSaving(true)
    try {
      const saved = await saveProduct({ ...data, id: editingProduct?.id })
      if ((saved as any).error) {
        throw new Error((saved as any).error);
      }
      if (editingProduct) {
        setProducts((prev) => prev.map((p) => p.id === (saved as any).id ? (saved as unknown as Product) : p))
      } else {
        setProducts((prev) => [...prev, (saved as unknown as Product)])
      }
      setOpen(false)
      setEditingProduct(null)
      reset()
    } catch (e: any) {
      console.error("Erro ao salvar:", e)
      alert(e.message || "Erro ao salvar produto no banco de dados.")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm("Tem certeza que deseja excluir este produto?")) return
    try {
      await deleteProduct(id)
      setProducts((prev) => prev.filter(p => p.id !== id))
    } catch (error) {
      console.error("Erro ao excluir:", error)
      alert("Erro ao excluir produto.")
    }
  }

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex flex-wrap justify-between items-start gap-3">

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="border-orange-300 text-orange-600 hover:bg-orange-50"
            onClick={() => router.push("/importacao?entidade=produtos")}
          >
            <FileSpreadsheet className="size-4 mr-2" />
            Importar via Planilha
          </Button>

          <Dialog open={open} onOpenChange={(v) => {
            setOpen(v)
            if (!v) { setEditingProduct(null); reset() }
          }}>
            <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700 text-white" />}>
              <Plus className="size-4 mr-2" /> Novo Produto
            </DialogTrigger>
            <DialogContent className="sm:max-w-[700px] w-[95vw] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingProduct ? "Editar Produto" : "Cadastrar Novo Produto"}</DialogTitle>
                <DialogDescription>
                  Insira as dimensões e propriedades do produto para o cálculo de empilhamento.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
                <div>
                  <label className="block text-sm font-medium mb-1">SKU</label>
                  <Input {...register("sku")} placeholder="Ex: COL-CAS-D33" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Descrição</label>
                  <Input {...register("descricao")} placeholder="Ex: Colchão Casal D33" />
                  {errors.descricao && <p className="text-sm text-destructive mt-1">{errors.descricao.message}</p>}
                </div>
                
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium mb-3 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-600" {...register("isKit")} />
                    Este produto possui múltiplos volumes (Kit / Conjunto)
                  </label>
                </div>

                {!isKit ? (
                  <>
                    <div className="grid grid-cols-3 gap-4">
                      {(["comprimentoUtil", "larguraUtil", "alturaUtil"] as const).map((campo, i) => (
                        <div key={campo}>
                          <label className="block text-sm font-medium mb-1">
                            {["Comp. (cm)", "Largura (cm)", "Altura (cm)"][i]}
                          </label>
                          <Input type="number" {...register(campo)} placeholder={["188", "138", "30"][i]} />
                          {errors[campo] && <p className="text-sm text-destructive mt-1">{errors[campo]?.message}</p>}
                        </div>
                      ))}
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Peso (kg)</label>
                      <Input type="number" step="0.1" {...register("pesoKg")} placeholder="Ex: 25.5" />
                      {errors.pesoKg && <p className="text-sm text-destructive mt-1">{errors.pesoKg?.message}</p>}
                    </div>
                  </>
                ) : (
                  <div className="space-y-4 border rounded-lg p-4 bg-zinc-50">
                    <div className="flex justify-between items-center">
                      <h4 className="font-semibold text-zinc-800">Volumes do Kit</h4>
                      <Button type="button" variant="outline" size="sm" onClick={() => append({ descricao: "", comprimentoUtil: 0, larguraUtil: 0, alturaUtil: 0, pesoKg: 0 })}>
                        <Plus className="size-4 mr-1" /> Adicionar Volume
                      </Button>
                    </div>
                    {errors.kitVolumesJson?.message && <p className="text-sm text-destructive">{errors.kitVolumesJson.message as string}</p>}
                    {fields.map((field, index) => (
                      <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-3 border rounded shadow-sm relative">
                        <div className="md:col-span-12 mb-1">
                          <label className="block text-xs font-medium mb-1">Descrição</label>
                          <Input {...register(`kitVolumesJson.${index}.descricao`)} placeholder="Ex: Base" />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium mb-1">Comp. (cm)</label>
                          <Input type="number" {...register(`kitVolumesJson.${index}.comprimentoUtil`)} placeholder="0" />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium mb-1">Larg. (cm)</label>
                          <Input type="number" {...register(`kitVolumesJson.${index}.larguraUtil`)} placeholder="0" />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-xs font-medium mb-1">Alt. (cm)</label>
                          <Input type="number" {...register(`kitVolumesJson.${index}.alturaUtil`)} placeholder="0" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-xs font-medium mb-1">Peso (kg)</label>
                          <Input type="number" step="0.1" {...register(`kitVolumesJson.${index}.pesoKg`)} placeholder="0" />
                        </div>
                        <div className="md:col-span-1 flex justify-center pb-1">
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => remove(index)}>
                            <Trash className="size-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" disabled={isSaving} className="bg-orange-600 hover:bg-orange-700 text-white">
                    {isSaving ? "Salvando..." : (editingProduct ? "Salvar Alterações" : "Salvar Produto")}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* ── Cards Totalizadores ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Package} label="Total de Produtos" value={stats.total}
          sub={`${filtered.length} exibidos`}
          color="bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400"
        />
        <StatCard
          icon={Tag} label="Com SKU" value={stats.comSku}
          sub={`${stats.semSku} sem SKU`}
          color="bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
        />
        <StatCard
          icon={Scale} label="Peso Médio" value={`${stats.pesoMedio} kg`}
          sub="por produto"
          color="bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400"
        />
        <StatCard
          icon={Ruler} label="Volume Médio" value={`${stats.volumeMedio} m³`}
          sub="comp × larg × alt"
          color="bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400"
        />
      </div>

      {/* ── Busca e Filtros ── */}
      <div className="rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-3 shadow">
        {/* Linha principal */}
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-400 pointer-events-none" />
            <input
              value={filtros.texto}
              onChange={(e) => setFiltros((f) => ({ ...f, texto: e.target.value }))}
              placeholder="Buscar por descrição ou SKU..."
              className="w-full h-10 pl-9 pr-4 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          <button
            onClick={() => setShowFiltrosAvancados((v) => !v)}
            className={cn(
              "h-10 px-4 rounded-lg border text-sm font-medium flex items-center gap-2 transition-colors",
              showFiltrosAvancados
                ? "bg-orange-600 border-orange-600 text-white"
                : "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            )}
          >
            <SlidersHorizontal className="size-4" />
            Filtros avançados
            {hasFilters && (
              <span className="ml-1 rounded-full bg-white/30 dark:bg-zinc-700 px-1.5 text-xs">
                {chips.length}
              </span>
            )}
          </button>

          {hasFilters && (
            <button
              onClick={() => setFiltros(FILTROS_VAZIOS)}
              className="h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-500 hover:text-red-500 flex items-center gap-1 transition-colors"
            >
              <X className="size-4" /> Limpar
            </button>
          )}
        </div>

        {/* Filtros avançados */}
        {showFiltrosAvancados && (
          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Altura mín. (cm)</label>
              <input
                type="number" min={0} value={filtros.alturaMin}
                onChange={(e) => setFiltros((f) => ({ ...f, alturaMin: e.target.value }))}
                placeholder="0"
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Altura máx. (cm)</label>
              <input
                type="number" min={0} value={filtros.alturaMax}
                onChange={(e) => setFiltros((f) => ({ ...f, alturaMax: e.target.value }))}
                placeholder="∞"
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Peso mín. (kg)</label>
              <input
                type="number" min={0} step="0.1" value={filtros.pesoMin}
                onChange={(e) => setFiltros((f) => ({ ...f, pesoMin: e.target.value }))}
                placeholder="0"
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Peso máx. (kg)</label>
              <input
                type="number" min={0} step="0.1" value={filtros.pesoMax}
                onChange={(e) => setFiltros((f) => ({ ...f, pesoMax: e.target.value }))}
                placeholder="∞"
                className="w-full h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div className="col-span-2 md:col-span-4 flex items-center gap-2">
              <button
                onClick={() => setFiltros((f) => ({ ...f, soComSku: !f.soComSku }))}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                  filtros.soComSku
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50"
                )}
              >
                <Tag className="size-3.5" />
                Somente com SKU
              </button>
            </div>
          </div>
        )}

        {/* Chips de filtros ativos */}
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {chips.map((c) => (
              <FilterChip key={c.key} label={c.label} onRemove={() => removeChip(c.key)} />
            ))}
          </div>
        )}
      </div>

      {/* ── Grid de Cards ── */}
      {paginated.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Box className="size-12 text-zinc-300 dark:text-zinc-600 mb-4" />
          <p className="font-semibold text-zinc-500 dark:text-zinc-400">Nenhum produto encontrado</p>
          {hasFilters && (
            <button onClick={() => setFiltros(FILTROS_VAZIOS)} className="mt-2 text-sm text-orange-500 hover:underline">
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paginated.map((product) => (
            <div
              key={product.id}
              className="group relative overflow-hidden rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6 shadow transition-all hover:shadow-lg hover:border-orange-300 dark:hover:border-orange-700"
            >
              {/* Ícone + nome */}
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                  <Box className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-50 leading-snug line-clamp-2">
                    {product.descricao}
                  </h3>
                  {product.sku
                    ? <span className="inline-flex items-center gap-1 mt-1 text-xs font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded">{product.sku}</span>
                    : <span className="text-xs text-zinc-400 italic mt-1 inline-block">Sem SKU</span>
                  }
                </div>
              </div>

              {/* Dimensões */}
              {product.isKit ? (
                <div className="mt-4 text-center text-xs border-t border-zinc-100 dark:border-zinc-800 pt-3 flex flex-col gap-1 items-center">
                  <span className="inline-block text-orange-600 font-semibold bg-orange-100 dark:bg-orange-900/30 px-2 py-0.5 rounded-full mb-1">
                    Kit ({Array.isArray(product.kitVolumesJson) ? product.kitVolumesJson.length : 0} volumes)
                  </span>
                  {Array.isArray(product.kitVolumesJson) && product.kitVolumesJson.slice(0, 2).map((v: any, i: number) => (
                    <div key={i} className="text-zinc-500 dark:text-zinc-400 truncate w-full px-2" title={v.descricao}>
                      {v.descricao}: {n(v.comprimentoUtil)}x{n(v.larguraUtil)}x{n(v.alturaUtil)} cm
                    </div>
                  ))}
                  {Array.isArray(product.kitVolumesJson) && product.kitVolumesJson.length > 2 && (
                    <div className="text-zinc-400 italic">+{product.kitVolumesJson.length - 2} volume(s)</div>
                  )}
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-1 text-center text-xs border-t border-zinc-100 dark:border-zinc-800 pt-3">
                  {[
                    { label: "Comp.", value: product.comprimentoUtil },
                    { label: "Largura", value: product.larguraUtil },
                    { label: "Altura", value: product.alturaUtil },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <div className="text-zinc-400">{label}</div>
                      <div className="font-semibold text-zinc-700 dark:text-zinc-300">{n(value)} cm</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Peso */}
              <div className="mt-2 flex items-center justify-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                <Scale className="size-3" />
                <span>{n(product.pesoKg)} kg</span>
                <span className="mx-1 text-zinc-300">·</span>
                <span>{product.isKit ? (Array.isArray(product.kitVolumesJson) ? product.kitVolumesJson.reduce((acc, v) => acc + ((n(v.comprimentoUtil) * n(v.larguraUtil) * n(v.alturaUtil)) / 1_000_000), 0) : 0).toFixed(3) : ((n(product.comprimentoUtil) * n(product.larguraUtil) * n(product.alturaUtil)) / 1_000_000).toFixed(3)} m³</span>
              </div>

              {/* Ações hover */}
              <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm rounded-lg p-0.5 shadow-sm border border-zinc-200 dark:border-zinc-800">
                <Button
                  variant="ghost" size="icon-sm" className="h-7 w-7 text-blue-500 hover:text-blue-600 hover:bg-blue-50" title="Duplicar"
                  onClick={(e) => { 
                    e.stopPropagation();
                    setEditingProduct(null); // Force as New Product
                    setOpen(true); 
                    reset({ 
                      descricao: product.descricao + " (Cópia)",
                      comprimentoUtil: product.isKit ? 0 : n(product.comprimentoUtil), 
                      larguraUtil: product.isKit ? 0 : n(product.larguraUtil), 
                      alturaUtil: product.isKit ? 0 : n(product.alturaUtil), 
                      pesoKg: product.isKit ? 0 : n(product.pesoKg), 
                      isKit: product.isKit || false,
                      kitVolumesJson: product.kitVolumesJson || [],
                      sku: "" 
                    }); 
                  }}
                >
                  <Files className="size-3.5" />
                </Button>
                <Button
                  variant="ghost" size="icon-sm" className="h-7 w-7" title="Editar"
                  onClick={(e) => { 
                    e.stopPropagation();
                    setEditingProduct(product); 
                    setOpen(true); 
                    reset({ ...product, comprimentoUtil: product.isKit ? 0 : n(product.comprimentoUtil), larguraUtil: product.isKit ? 0 : n(product.larguraUtil), alturaUtil: product.isKit ? 0 : n(product.alturaUtil), pesoKg: product.isKit ? 0 : n(product.pesoKg), isKit: product.isKit || false, kitVolumesJson: product.kitVolumesJson || [], sku: product.sku ?? "" });
                  }}
                >
                  <Pencil className="size-3.5 text-zinc-500" />
                </Button>
                <Button variant="ghost" size="icon-sm" className="h-7 w-7" title="Excluir" onClick={(e) => handleDelete(product.id, e)}>
                  <Trash className="size-3.5 text-red-400" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Paginação ── */}
      <div className="flex justify-between items-center border-t pt-4">
        <p className="text-sm text-zinc-500">
          {filtered.length === 0
            ? "Nenhum resultado"
            : `${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filtered.length)} de ${filtered.length} produto${filtered.length !== 1 ? "s" : ""}`
          }
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm"
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}>
            Anterior
          </Button>
          <Button variant="outline" size="sm"
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages || filtered.length === 0}>
            Próximo
          </Button>
        </div>
      </div>
    </div>
  )
}
