"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import Link from "next/link"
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
import { Truck, Plus, Pencil, Trash, Box, FileSpreadsheet } from "lucide-react"
import { useRouter } from "next/navigation"
import { getVehicles, createVehicle, updateVehicle, deleteVehicle } from "@/lib/actions/vehicles"
import { uploadVehicleImage } from "@/lib/actions/upload"

// Schema de validação
const vehicleSchema = z.object({
  descricao: z.string().min(1, "Descrição é obrigatória"),
  placa: z.string().optional(),
  renavam: z.string().optional(),
  comprimentoUtil: z.coerce.number().positive("Deve ser maior que zero"),
  larguraUtil: z.coerce.number().positive("Deve ser maior que zero"),
  alturaUtil: z.coerce.number().positive("Deve ser maior que zero"),
  capacidadeKg: z.coerce.number().positive("Deve ser maior que zero").optional(),
  consumoMedio: z.coerce.number().positive("Deve ser maior que zero").optional(),
})

type VehicleFormData = z.infer<typeof vehicleSchema>

interface Vehicle extends VehicleFormData {
  id: string;
  imagemUrl?: string | null;
}

export default function VeiculosPage() {
  const router = useRouter()
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([])
  const [editingVehicle, setEditingVehicle] = React.useState<Vehicle | null>(null)
  const [open, setOpen] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [imageFile, setImageFile] = React.useState<File | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const itemsPerPage = 10

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(vehicleSchema) as any,
  })

  const loadVehicles = React.useCallback(async () => {
    const data = await getVehicles();
    setVehicles(data.map(v => ({
      id: v.id,
      descricao: v.descricao,

      comprimentoUtil: Number(v.comprimentoUtil),
      larguraUtil: Number(v.larguraUtil),
      alturaUtil: Number(v.alturaUtil),
      capacidadeKg: v.capacidadeKg ? Number(v.capacidadeKg) : undefined,
      consumoMedio: v.consumoMedio ? Number(v.consumoMedio) : undefined,
      imagemUrl: v.imagemUrl,
    })));
  }, []);

  React.useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const onSubmit = async (data: VehicleFormData) => {
    setUploading(true);
    let imagemUrl = editingVehicle?.imagemUrl;

    if (imageFile) {
      const formData = new FormData();
      formData.append("file", imageFile);
      const result = await uploadVehicleImage(formData);
      if (result.success && result.url) {
        imagemUrl = result.url;
      } else {
        alert("Erro ao enviar imagem: " + result.error);
        setUploading(false);
        return;
      }
    }

    const payload = { ...data, imagemUrl };

    if (editingVehicle) {
      const res = await updateVehicle(editingVehicle.id, payload);
      if (res.success) {
        alert("Veículo atualizado com sucesso!");
        loadVehicles();
      } else {
        alert("Erro ao atualizar veículo.");
      }
    } else {
      const res = await createVehicle(payload);
      if (res.success) {
        alert("Veículo cadastrado com sucesso!");
        loadVehicles();
      } else {
        alert("Erro ao cadastrar veículo.");
      }
    }
    setOpen(false)
    setEditingVehicle(null)
    setImageFile(null)
    setUploading(false)
    reset()
  }

  const handleDelete = async (id: string) => {
    if (confirm("Tem certeza que deseja excluir este veículo?")) {
      const res = await deleteVehicle(id);
      if (res.success) {
        alert("Veículo excluído com sucesso!");
        loadVehicles();
      } else {
        alert("Erro ao excluir veículo.");
      }
    }
  }

  const totalPages = Math.ceil(vehicles.length / itemsPerPage)
  const currentVehicles = vehicles.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">


        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="border-primary/30 text-primary hover:bg-primary/5"
            onClick={() => router.push('/importacao?entidade=veiculos')}
          >
            <FileSpreadsheet className="size-4 mr-2" />
            Importar via Planilha
          </Button>

          {/* Dialog com o Formulário */}
          <Dialog open={open} onOpenChange={(isOpen) => {
          setOpen(isOpen)
          if (!isOpen) {
            setEditingVehicle(null)
            setImageFile(null)
            reset({
              descricao: "",
              placa: "",
              renavam: "",
              comprimentoUtil: 0,
              larguraUtil: 0,
              alturaUtil: 0,
              capacidadeKg: 0,
              consumoMedio: 0,
            })
          }
        }}>
          <DialogTrigger render={<Button className="bg-primary hover:bg-primary/90 text-white" />}>
            <Plus className="size-4 mr-2" /> Novo Veículo
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingVehicle ? "Editar Veículo" : "Cadastrar Novo Veículo"}</DialogTitle>
              <DialogDescription>
                Insira as dimensões úteis internas do baú para o cálculo de cubagem.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
              <div>
                <label className="block text-sm font-medium mb-1">Descrição</label>
                <Input {...register("descricao")} placeholder="Ex: Caminhão Baú Truck" />
                {errors.descricao && (
                  <p className="text-sm text-destructive mt-1">{errors.descricao.message}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Placa</label>
                  <Input {...register("placa")} placeholder="Ex: AAA-1234" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">RENAVAM</label>
                  <Input {...register("renavam")} placeholder="Ex: 12345678901" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Comp. (cm)</label>
                  <Input type="number" {...register("comprimentoUtil")} placeholder="Ex: 850" />
                  {errors.comprimentoUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.comprimentoUtil.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Largura (cm)</label>
                  <Input type="number" {...register("larguraUtil")} placeholder="Ex: 245" />
                  {errors.larguraUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.larguraUtil.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Altura (cm)</label>
                  <Input type="number" {...register("alturaUtil")} placeholder="Ex: 260" />
                  {errors.alturaUtil && (
                    <p className="text-sm text-destructive mt-1">{errors.alturaUtil.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Capacidade de Carga (kg)</label>
                  <Input type="number" {...register("capacidadeKg")} placeholder="Ex: 12000" />
                  {errors.capacidadeKg && (
                    <p className="text-sm text-destructive mt-1">{errors.capacidadeKg.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Consumo Médio (km/l)</label>
                  <Input type="number" step="0.1" {...register("consumoMedio")} placeholder="Ex: 2.5" />
                  {errors.consumoMedio && (
                    <p className="text-sm text-destructive mt-1">{errors.consumoMedio.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Imagem do Veículo</label>
                <Input type="file" accept="image/*" onChange={(e) => {
                  if (e.target.files?.[0]) setImageFile(e.target.files[0])
                }} />
                {editingVehicle?.imagemUrl && !imageFile && (
                  <p className="text-xs text-zinc-500 mt-1">Imagem atual já enviada.</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={uploading}>Cancelar</Button>
                <Button type="submit" disabled={uploading} className="bg-primary hover:bg-primary/90 text-white">
                  {uploading ? "Salvando..." : editingVehicle ? "Salvar Alterações" : "Salvar Veículo"}
                </Button>
              </div>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Listagem em Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {currentVehicles.map((vehicle) => (
          <div key={vehicle.id} className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900 flex flex-col">
            
            {vehicle.imagemUrl ? (
              <div className="w-full h-40 mb-4 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={vehicle.imagemUrl} alt={vehicle.descricao} className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="w-full h-40 mb-4 rounded-xl overflow-hidden bg-primary/5 dark:bg-primary/90/20 flex items-center justify-center text-primary dark:text-primary/40 shrink-0">
                <Truck className="size-12 opacity-50" />
              </div>
            )}

            <div className="flex-1">
              <h3 className="font-semibold text-lg text-zinc-900 dark:text-zinc-50">{vehicle.descricao}</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                Capacidade: <span className="font-medium text-zinc-700 dark:text-zinc-300">{vehicle.capacidadeKg ? `${vehicle.capacidadeKg} kg` : "Não informada"}</span>
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Placa: {vehicle.placa || "N/D"} | RENAVAM: {vehicle.renavam || "N/D"} | Consumo: {vehicle.consumoMedio ? `${vehicle.consumoMedio} km/l` : "N/D"}
              </p>
              <p className="text-sm font-medium text-primary dark:text-primary/40 mt-2">
                Volume Útil: {((vehicle.comprimentoUtil * vehicle.larguraUtil * vehicle.alturaUtil) / 1000000).toFixed(2)} m³
              </p>
            </div>
            
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm border-t pt-4">
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Comp.</div>
                <div className="font-medium">{vehicle.comprimentoUtil} cm</div>
              </div>
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Largura</div>
                <div className="font-medium">{vehicle.larguraUtil} cm</div>
              </div>
              <div>
                <div className="text-zinc-500 dark:text-zinc-400">Altura</div>
                <div className="font-medium">{vehicle.alturaUtil} cm</div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t flex gap-2">
              <Button 
                variant="outline"
                className="w-1/2"
                onClick={() => {
                  setEditingVehicle(vehicle)
                  setOpen(true)
                  reset(vehicle)
                }}
              >
                <Pencil className="size-4 mr-2 text-zinc-500" />
                Editar
              </Button>
              <Button render={<Link href={`/cadastros/veiculos/${vehicle.id}`} />} className="w-1/2 bg-primary hover:bg-primary/90 text-white">
                <Box className="size-4 mr-2" />
                Ver 3D
              </Button>
            </div>

            <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button 
                variant="ghost" 
                size="icon-sm" 
                className="h-8 w-8"
                onClick={() => handleDelete(vehicle.id)}
                title="Excluir Veículo"
              >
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
