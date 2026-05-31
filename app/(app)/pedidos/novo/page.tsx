"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Plus, Trash } from "lucide-react"
import { getProducts } from "@/lib/actions/products"
import * as React from "react"

const itemSchema = z.object({
  produtoId: z.string().min(1, "Selecione um produto"),
  quantidade: z.coerce.number().int().positive("Deve ser pelo menos 1"),
  stopId: z.coerce.number().int().positive("Deve ser a ordem de entrega"),
})

const orderSchema = z.object({
  clienteNome: z.string().min(1, "Nome do cliente é obrigatório"),
  codigoErp: z.string().optional(),
  itens: z.array(itemSchema).min(1, "Adicione pelo menos um item"),
})

type OrderFormData = z.infer<typeof orderSchema>

export default function NovoPedidoPage() {
  const [products, setProducts] = React.useState<any[]>([])

  React.useEffect(() => {
    getProducts().then(setProducts)
  }, [])

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<OrderFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(orderSchema) as any,
    defaultValues: {
      itens: [{ produtoId: "", quantidade: 1, stopId: 1 }],
    },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "itens",
  })

  const onSubmit = (data: OrderFormData) => {
    console.log(data)
    alert("Pedido aberto com sucesso! (Simulação)")
  }

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Abertura de Pedido</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Nome do Cliente</label>
            <Input {...register("clienteNome")} placeholder="Ex: Silas Silva" />
            {errors.clienteNome && (
              <p className="text-sm text-destructive mt-1">{errors.clienteNome.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Código ERP (Opcional)</label>
            <Input {...register("codigoErp")} placeholder="Ex: PED-12345" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Itens do Pedido</h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ produtoId: "", quantidade: 1, stopId: fields.length + 1 })}
            >
              <Plus className="size-4 mr-1" /> Add Item
            </Button>
          </div>

          {errors.itens && !Array.isArray(errors.itens) && (
            <p className="text-sm text-destructive">{errors.itens.message}</p>
          )}

          {fields.map((field, index) => (
            <div key={field.id} className="grid grid-cols-12 gap-3 items-end border p-3 rounded-lg relative">
              <div className="col-span-5">
                <label className="block text-sm font-medium mb-1">Produto</label>
                <select 
                  {...register(`itens.${index}.produtoId`)} 
                  className="flex h-9 w-full rounded-md border border-input bg-white dark:bg-zinc-900 px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">Selecione um produto</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      [{product.sku || 'S/N'}] {product.descricao}
                    </option>
                  ))}
                </select>
                {errors.itens?.[index]?.produtoId && (
                  <p className="text-sm text-destructive mt-1">{errors.itens[index].produtoId.message}</p>
                )}
              </div>
              <div className="col-span-3">
                <label className="block text-sm font-medium mb-1">Quantidade</label>
                <Input type="number" {...register(`itens.${index}.quantidade`)} />
                {errors.itens?.[index]?.quantidade && (
                  <p className="text-sm text-destructive mt-1">{errors.itens[index].quantidade.message}</p>
                )}
              </div>
              <div className="col-span-3">
                <label className="block text-sm font-medium mb-1">Stop ID (Entrega)</label>
                <Input type="number" {...register(`itens.${index}.stopId`)} />
                {errors.itens?.[index]?.stopId && (
                  <p className="text-sm text-destructive mt-1">{errors.itens[index].stopId.message}</p>
                )}
              </div>
              <div className="col-span-1 text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                >
                  <Trash className="size-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Button type="submit" className="w-full">Abrir Pedido</Button>
      </form>
    </div>
  )
}
