"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { User, Plus, Pencil, Trash, MapPin, Globe, Eye } from "lucide-react";
import { useRouter } from "next/navigation";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import {
  getClients,
  createClient,
  updateClient,
  deleteClient,
} from "@/lib/actions/clients";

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
}

export default function ClientesPage() {
  const router = useRouter();
  const [clients, setClients] = React.useState<Client[]>([]);
  const [editingClient, setEditingClient] = React.useState<Client | null>(null);
  const [open, setOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 10;
  const [mapOpen, setMapOpen] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      nome: "",
      endereco: "",
    },
  });

  const loadClients = React.useCallback(async () => {
    const data = await getClients();
    setClients(
      data.map((c) => ({
        id: c.id,
        nome: c.nome,
        endereco: c.endereco || undefined,
        lat: c.lat,
        lng: c.lng,
      })),
    );
  }, []);

  React.useEffect(() => {
    loadClients();
  }, [loadClients]);

  const onSubmit = async (data: ClientFormData) => {
    if (editingClient) {
      const res = await updateClient(editingClient.id, data);
      if (res.success) {
        alert("Cliente atualizado com sucesso!");
        loadClients();
      } else {
        alert("Erro ao atualizar cliente.");
      }
    } else {
      const res = await createClient(data);
      if (res.success) {
        alert("Cliente cadastrado com sucesso!");
        loadClients();
      } else {
        alert("Erro ao cadastrar cliente.");
      }
    }
    setOpen(false);
    setEditingClient(null);
    reset();
  };

  const handleDelete = async (id: string) => {
    if (confirm("Tem certeza que deseja excluir este cliente?")) {
      const res = await deleteClient(id);
      if (res.success) {
        alert("Cliente excluído com sucesso!");
        loadClients();
      } else {
        alert("Erro ao excluir cliente.");
      }
    }
  };

  const totalPages = Math.ceil(clients.length / itemsPerPage);
  const currentClients = clients.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Cadastro de Clientes
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400">
            Gerencie a lista de clientes e suas localizações.
          </p>
        </div>

        {/* Dialog com o Formulário */}
        <Dialog
          open={open}
          onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) {
              setEditingClient(null);
              reset({
                nome: "",
                endereco: "",
                lat: undefined,
                lng: undefined,
              });
            }
          }}
        >
          <DialogTrigger
            render={
              <Button className="bg-orange-600 hover:bg-orange-700 text-white" />
            }
          >
            <Plus className="size-4 mr-2" /> Novo Cliente
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingClient ? "Editar Cliente" : "Cadastrar Novo Cliente"}
              </DialogTitle>
              <DialogDescription>
                Insira os dados do cliente e as coordenadas para a rota.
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

              <div className="flex justify-between items-center pt-2">
                <span className="text-sm font-medium">Coordenadas</span>
                <Dialog open={mapOpen} onOpenChange={setMapOpen}>
                  <DialogTrigger
                    render={
                      <Button type="button" variant="outline" size="sm" />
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
                          ? {
                              lat: Number(watch("lat")),
                              lng: Number(watch("lng")),
                            }
                          : undefined
                      }
                    />
                  </DialogContent>
                </Dialog>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Latitude
                  </label>
                  <Input
                    type="number"
                    step="any"
                    {...register("lat")}
                    placeholder="Ex: -23.55052"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Longitude
                  </label>
                  <Input
                    type="number"
                    step="any"
                    {...register("lng")}
                    placeholder="Ex: -46.633308"
                  />
                </div>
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
                  {editingClient ? "Salvar Alterações" : "Salvar Cliente"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>


      </div>

      {/* Listagem em Cards */}
      {clients.length === 0 ? (
        <div className="p-8 border border-dashed rounded-lg text-center text-muted-foreground">
          Nenhum cliente cadastrado ainda.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {currentClients.map((client) => (
            <div
              key={client.id}
              className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                  <User className="size-6" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">
                    {client.nome}
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <MapPin className="size-3" /> {client.endereco || "Sem endereço"}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Lat: {client.lat || "N/D"} | Lng: {client.lng || "N/D"}
                  </p>
                </div>
              </div>

              <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="h-8 w-8"
                  onClick={() => {
                    router.push(`/cadastros/clientes/${client.id}`);
                  }}
                >
                  <Eye className="size-4 text-zinc-500 hover:text-zinc-900" />
                </Button>

              </div>
            </div>
          ))}
        </div>
      )}

      {/* Barra de Paginação */}
      {clients.length > 0 && (
        <div className="flex justify-between items-center border-t pt-4">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Página {currentPage} de {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage((prev) => Math.min(prev + 1, totalPages))
              }
              disabled={currentPage === totalPages}
            >
              Próximo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
