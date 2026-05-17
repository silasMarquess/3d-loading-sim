"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Box, Plus, Pencil, Trash } from "lucide-react"

// Schema de validação
const productSchema = z.object({
  sku: z.string().optional(),
  descricao: z.string().min(1, "Descrição é obrigatória"),
  comprimentoUtil: z.coerce.number().positive("Deve ser maior que zero"),
  larguraUtil: z.coerce.number().positive("Deve ser maior que zero"),
  alturaUtil: z.coerce.number().positive("Deve ser maior que zero"),
  pesoKg: z.coerce.number().positive("Deve ser maior que zero"),
  podeDeitar: z.boolean().default(false),
  podeDeLado: z.boolean().default(false),
  paddingLogisticoMm: z.coerce.number().optional(),
  faceObrigatoriaCima: z.enum(["TOP", "BOTTOM", "ANY"]).default("ANY"),
  limiteCargaSobreProdutoKg: z.coerce.number().optional(),
})

type ProductFormData = z.infer<typeof productSchema>

// Dados fictícios para a listagem
export const dummyProducts = [
  {
    id: "1",
    sku: "COL-CAS-D33",
    descricao: "Colchão Casal D33",
    comprimentoUtil: 188,
    larguraUtil: 138,
    alturaUtil: 30,
    pesoKg: 25,
    podeDeitar: true,
    podeDeLado: true,
  },
  {
    id: "2",
    sku: "COL-SOL-D28",
    descricao: "Colchão Solteiro D28",
    comprimentoUtil: 188,
    larguraUtil: 88,
    alturaUtil: 20,
    pesoKg: 15,
    podeDeitar: true,
    podeDeLado: true,
  },
  {
    id: "3",
    sku: "TRAV-NASA",
    descricao: "Travesseiro Nasa",
    comprimentoUtil: 60,
    larguraUtil: 40,
    alturaUtil: 12,
    pesoKg: 1.5,
    podeDeitar: true,
    podeDeLado: true,
  },
]

import { getProducts } from "@/lib/actions/products"

export default function ProdutosPage() {
  const [products, setProducts] = React.useState<any[]>([])
  const [editingProduct, setEditingProduct] = React.useState<any | null>(null)
  const [open, setOpen] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const itemsPerPage = 10

  React.useEffect(() => {
    const loadProducts = async () => {
      const data = await getProducts()
      setProducts(data)
    }
    loadProducts()
  }, [])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      podeDeitar: false,
      podeDeLado: false,
      faceObrigatoriaCima: "ANY",
    }
  })

  const onSubmit = (data: ProductFormData) => {
    console.log(data)
    if (editingProduct) {
      setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...data } : p))
      alert("Produto atualizado com sucesso! (Simulação)")
    } else {
      const newProduct = {
        id: String(products.length + 1),
        ...data,
      }
      setProducts(prev => [...prev, newProduct])
      alert("Produto cadastrado com sucesso! (Simulação)")
    }
    setOpen(false)
    setEditingProduct(null)
    reset()
  }

  const totalPages = Math.ceil(products.length / itemsPerPage)
  const currentProducts = products.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Cadastro de Produtos</h2>
          <p className="text-zinc-500 dark:text-zinc-400">Gerencie o catálogo de itens para carregamento.</p>
        </div>

        {/* Dialog com o Formulário */}
        <Dialog open={open} onOpenChange={(isOpen) => {
          setOpen(isOpen)
          if (!isOpen) {
            setEditingProduct(null)
            reset({
              sku: "",
              descricao: "",
              comprimentoUtil: 0,
              larguraUtil: 0,
              alturaUtil: 0,
              pesoKg: 0,
              podeDeitar: false,
              podeDeLado: false,
              paddingLogisticoMm: undefined,
              faceObrigatoriaCima: "ANY",
              limiteCargaSobreProdutoKg: undefined,
            })
          }
        }}>
          <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700 text-white" />}>
            <Plus className="size-4 mr-2" /> Novo Produto
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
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
                {errors.descricao && (
                  <p className="text-sm text-destructive mt-1">{errors.descricao.message}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Comp. (cm)</label>
                  <Input type="number" {...register("comprimentoUtil")} placeholder="Ex: 188" />
                  {errors.comprimentoUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.comprimentoUtil.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Largura (cm)</label>
                  <Input type="number" {...register("larguraUtil")} placeholder="Ex: 138" />
                  {errors.larguraUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.larguraUtil.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Altura (cm)</label>
                  <Input type="number" {...register("alturaUtil")} placeholder="Ex: 30" />
                  {errors.alturaUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.alturaUtil.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Peso (kg)</label>
                <Input type="number" step="0.1" {...register("pesoKg")} placeholder="Ex: 25.5" />
                {errors.pesoKg && (
                  <p className="text-sm text-destructive mt-1">{errors.pesoKg.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Padding Logístico (mm)</label>
                  <Input type="number" {...register("paddingLogisticoMm")} placeholder="Ex: 5" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Limite de Carga (kg)</label>
                  <Input type="number" step="0.1" {...register("limiteCargaSobreProdutoKg")} placeholder="Ex: 100" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Face Obrigatória para Cima</label>
                <select {...register("faceObrigatoriaCima")} className="flex h-9 w-full rounded-md border border-input bg-white dark:bg-zinc-900 px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
                  <option value="ANY">Qualquer (ANY)</option>
                  <option value="TOP">Topo (TOP)</option>
                  <option value="BOTTOM">Base (BOTTOM)</option>
                </select>
              </div>

              <div className="flex gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register("podeDeitar")} className="rounded border-zinc-300 text-orange-600 focus:ring-orange-500" />
                  <span className="text-sm font-medium">Pode deitar</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register("podeDeLado")} className="rounded border-zinc-300 text-orange-600 focus:ring-orange-500" />
                  <span className="text-sm font-medium">Pode ficar de lado</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button type="submit" className="bg-orange-600 hover:bg-orange-700 text-white">
                  {editingProduct ? "Salvar Alterações" : "Salvar Produto"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Listagem em Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {currentProducts.map((product) => (
          <div key={product.id} className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                <Box className="size-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">{product.descricao}</h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Peso: {product.pesoKg} kg
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Giro: {product.podeDeitar ? "Sim" : "Não"} | Lado: {product.podeDeLado ? "Sim" : "Não"}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Padding: {product.paddingLogisticoMm ? `${product.paddingLogisticoMm} mm` : "N/D"} | Face: {product.faceObrigatoriaCima || "ANY"}
                </p>
                {product.limiteCargaSobreProdutoKg && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Limite Carga: {product.limiteCargaSobreProdutoKg} kg
                  </p>
                )}
              </div>
            </div>
            
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm border-t pt-4">
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Comp.</div>
                <div className="font-medium">{product.comprimentoUtil} cm</div>
              </div>
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Largura</div>
                <div className="font-medium">{product.larguraUtil} cm</div>
              </div>
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Altura</div>
                <div className="font-medium">{product.alturaUtil} cm</div>
              </div>
            </div>

            <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button 
                variant="ghost" 
                size="icon-sm" 
                className="h-8 w-8"
                onClick={() => {
                  setEditingProduct(product)
                  setOpen(true)
                  reset(product)
                }}
              >
                <Pencil className="size-4 text-zinc-500 hover:text-zinc-900" />
              </Button>
              <Button variant="ghost" size="icon-sm" className="h-8 w-8">
                <Trash className="size-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Barra de Paginação */}
      <div className="flex justify-between items-center border-t pt-4">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Página {currentPage} de {totalPages}
        </p>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
          >
            Anterior
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
          >
            Próximo
          </Button>
        </div>
      </div>
    </div>
  )
}
