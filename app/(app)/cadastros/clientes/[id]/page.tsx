"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { getClient, updateClient, deleteClient } from "@/lib/actions/clients";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowLeft, MapPin, User, Pencil, Trash, Globe } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

// Schema de validação
const clientSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  endereco: z.string().optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

interface Client extends ClientFormData {
  id: string;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  cep?: string | null;
}

export default function ClienteDetalhesPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [client, setClient] = React.useState<Client | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [mapOpen, setMapOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClientFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(clientSchema) as any,
    defaultValues: {
      nome: "",
      endereco: "",
    },
  });

  const loadClient = React.useCallback(async () => {
    if (id) {
      setLoading(true);
      const data = await getClient(id);
      if (data) {
        const clientData = {
          ...data,
          endereco: data.endereco ?? undefined,
        };
        setClient(clientData);
        reset(clientData);
      }
      setLoading(false);
    }
  }, [id, reset]);

  React.useEffect(() => {
    loadClient();
  }, [loadClient]);

  const onSubmit = async (data: ClientFormData) => {
    if (client) {
      const res = await updateClient(client.id, data);
      if (res.success) {
        alert("Cliente atualizado com sucesso!");
        loadClient();
      } else {
        alert("Erro ao atualizar cliente.");
      }
    }
    setOpen(false);
  };

  const handleDelete = async () => {
    if (client && confirm("Tem certeza que deseja excluir este cliente?")) {
      const res = await deleteClient(client.id);
      if (res.success) {
        alert("Cliente excluído com sucesso!");
        router.push("/cadastros/clientes");
      } else {
        alert("Erro ao excluir cliente.");
      }
    }
  };

  if (loading) {
    return <div className="p-6">Carregando...</div>;
  }

  if (!client) {
    return <div className="p-6">Cliente não encontrado.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => router.push("/cadastros/clientes")}>
          <ArrowLeft className="size-5" />
        </Button>
        <h2 className="text-2xl font-bold tracking-tight">Detalhes do Cliente</h2>
      </div>

      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl border shadow-sm relative group">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
            <User className="size-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
              {client.nome}
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-1 mt-1">
              <MapPin className="size-4" /> {[client.endereco, client.bairro, client.cidade ? `${client.cidade}${client.estado ? ` - ${client.estado}` : ''}` : client.estado, client.cep].filter(Boolean).join(", ") || "Sem endereço"}
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Lat: {client.lat || "N/D"} | Lng: {client.lng || "N/D"}
            </p>
          </div>
        </div>

        <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setOpen(true);
              reset(client);
            }}
          >
            <Pencil className="size-4 text-zinc-500 hover:text-zinc-900" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handleDelete}
          >
            <Trash className="size-4 text-destructive" />
          </Button>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 p-6 rounded-xl border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Localização no Mapa</h3>
        {client.lat && client.lng ? (
          <LocationPickerMap
            readOnly={true}
            defaultLocation={{ lat: client.lat, lng: client.lng }}
            height="600px"
          />
        ) : (
          <div className="p-8 border border-dashed rounded-lg text-center text-muted-foreground">
            Este cliente não possui coordenadas cadastradas.
          </div>
        )}
      </div>

      {/* Dialog de Edição */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Editar Cliente</DialogTitle>
            <DialogDescription>
              Altere os dados do cliente e salve.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
            <div>
              <label className="block text-sm font-medium mb-1">Nome</label>
              <Input {...register("nome")} placeholder="Ex: Cliente A" />
              {errors.nome && (
                <p className="text-sm text-destructive mt-1">
                  {errors.nome.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Endereço
              </label>
              <Input
                {...register("endereco")}
                placeholder="Ex: Av. Paulista, 1000"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Latitude
                </label>
                <Input
                  type="text"
                  {...register("lat")}
                  placeholder="Ex: -23.5505"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Longitude
                </label>
                <Input
                  type="text"
                  {...register("lng")}
                  placeholder="Ex: -46.6333"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Dialog open={mapOpen} onOpenChange={setMapOpen}>
                <DialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                    />
                  }
                >
                  <Globe className="size-4 mr-2" /> Selecionar no Mapa
                </DialogTrigger>
                <DialogContent className="sm:max-w-[800px] w-[90vw]" style={{ width: '800px', maxWidth: '90vw' }}>
                  <DialogHeader>
                    <DialogTitle>Selecionar localização exata</DialogTitle>
                    <DialogDescription>
                      Clique no mapa para definir a posição do cliente.
                    </DialogDescription>
                  </DialogHeader>
                  <LocationPickerMap
                    onLocationSelect={(loc) => {
                      setValue("lat", loc.lat);
                      setValue("lng", loc.lng);
                      setMapOpen(false);
                    }}
                    defaultLocation={
                      watch("lat") && watch("lng")
                        ? { lat: watch("lat")!, lng: watch("lng")! }
                        : undefined
                    }
                  />
                </DialogContent>
              </Dialog>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-orange-600 hover:bg-orange-700 text-white"
              >
                Salvar Alterações
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
