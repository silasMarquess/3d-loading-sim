"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  User, Plus, Eye, FileSpreadsheet, Search,
  X, SlidersHorizontal, MapPin, Globe,
  Users, CheckCircle2, AlertCircle, Map, Loader2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { LocationPickerMap } from "@/components/maps/LocationPickerMap";
import { getClients, createClient, updateClient } from "@/lib/actions/clients";

// ─── Schema ────────────────────────────────────────────────────────────────────
const clientSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  endereco: z.string().optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});
type ClientFormData = z.infer<typeof clientSchema>;

interface Client {
  id: string;
  nome: string;
  codigoErp?: string | null;
  endereco?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  cep?: string | null;
  lat?: number | null;
  lng?: number | null;
}

interface Filtros {
  texto: string;
  soComCoordenadas: boolean;
  soSemCoordenadas: boolean;
}
const FILTROS_VAZIOS: Filtros = { texto: "", soComCoordenadas: false, soSemCoordenadas: false };

// ─── StatCard ──────────────────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ComponentType<{ className?: string }>; label: string
  value: string | number; sub?: string; color: string
}) {
  return (
    <div className="rounded-2xl border border-zinc-300 dark:border-zinc-700 p-6 flex items-center gap-4 bg-white dark:bg-zinc-900 shadow">
      <div className={cn("rounded-xl p-4 shrink-0", color)}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-wide truncate">{label}</p>
        <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 leading-tight">{value}</p>
        {sub && <p className="text-xs text-zinc-400 truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ─── FilterChip ───────────────────────────────────────────────────────────────
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 text-xs px-3 py-1 font-medium">
      {label}
      <button onClick={onRemove} className="ml-1 hover:text-orange-900">
        <X className="size-3" />
      </button>
    </span>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────
export default function ClientesPage() {
  const router = useRouter();
  const [clients, setClients] = React.useState<Client[]>([]);
  const [editingClient, setEditingClient] = React.useState<Client | null>(null);
  const [open, setOpen] = React.useState(false);
  const [mapOpen, setMapOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [filtros, setFiltros] = React.useState<Filtros>(FILTROS_VAZIOS);
  const [showFiltrosAvancados, setShowFiltrosAvancados] = React.useState(false);
  const [isGeocoding, setIsGeocoding] = React.useState(false);
  const [geocodeMsg, setGeocodeMsg] = React.useState<string | null>(null);
  const itemsPerPage = 12;

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } =
    useForm<ClientFormData>({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      resolver: zodResolver(clientSchema) as any,
      defaultValues: { nome: "", endereco: "" },
    });

  const loadClients = React.useCallback(async () => {
    const data = await getClients();
    setClients(data.map((c) => ({
      id: c.id,
      nome: c.nome,
      codigoErp: (c as { codigoErp?: string | null }).codigoErp,
      endereco: c.endereco,
      bairro: (c as { bairro?: string | null }).bairro,
      cidade: (c as { cidade?: string | null }).cidade,
      estado: (c as { estado?: string | null }).estado,
      cep: (c as { cep?: string | null }).cep,
      lat: c.lat,
      lng: c.lng,
    })));
  }, []);

  React.useEffect(() => { loadClients(); }, [loadClients]);

  // ─── Estatísticas ────────────────────────────────────────────────────────────
  const stats = React.useMemo(() => {
    const total = clients.length;
    const comCoords = clients.filter((c) => c.lat && c.lng).length;
    const semCoords = total - comCoords;
    const comErp = clients.filter((c) => c.codigoErp).length;
    return { total, comCoords, semCoords, comErp };
  }, [clients]);

  // ─── Filtro ──────────────────────────────────────────────────────────────────
  const filtered = React.useMemo(() => {
    const txt = filtros.texto.toLowerCase().trim();
    return clients.filter((c) => {
      if (txt &&
        !c.nome.toLowerCase().includes(txt) &&
        !(c.endereco ?? "").toLowerCase().includes(txt) &&
        !(c.codigoErp ?? "").toLowerCase().includes(txt)
      ) return false;
      if (filtros.soComCoordenadas && !(c.lat && c.lng)) return false;
      if (filtros.soSemCoordenadas && (c.lat && c.lng)) return false;
      return true;
    });
  }, [clients, filtros]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  React.useEffect(() => { setCurrentPage(1); }, [filtros]);

  // ─── Chips ───────────────────────────────────────────────────────────────────
  const chips: { label: string; key: string }[] = [];
  if (filtros.texto) chips.push({ label: `"${filtros.texto}"`, key: "texto" });
  if (filtros.soComCoordenadas) chips.push({ label: "Com localização", key: "soComCoordenadas" });
  if (filtros.soSemCoordenadas) chips.push({ label: "Sem localização", key: "soSemCoordenadas" });

  const removeChip = (key: string) => {
    if (key === "texto") setFiltros((f) => ({ ...f, texto: "" }));
    if (key === "soComCoordenadas") setFiltros((f) => ({ ...f, soComCoordenadas: false }));
    if (key === "soSemCoordenadas") setFiltros((f) => ({ ...f, soSemCoordenadas: false }));
  };
  const hasFilters = chips.length > 0;

  // ─── Submit ──────────────────────────────────────────────────────────────────
  const onSubmit = async (data: ClientFormData) => {
    if (editingClient) {
      await updateClient(editingClient.id, data);
    } else {
      await createClient(data);
    }
    setOpen(false);
    setEditingClient(null);
    reset();
    loadClients();
  };

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex flex-wrap justify-between items-start gap-3">

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="border-orange-300 text-orange-600 hover:bg-orange-50"
            onClick={() => router.push("/importacao?entidade=clientes")}
          >
            <FileSpreadsheet className="size-4 mr-2" />
            Importar via Planilha
          </Button>

          <Button
            variant="outline"
            className="border-orange-300 text-orange-600 hover:bg-orange-50"
            disabled={isGeocoding}
            onClick={async () => {
              setIsGeocoding(true);
              setGeocodeMsg(null);
              let totalResolvidos = 0;
              let totalFalhas = 0;
              let restantes = 1;
              try {
                do {
                  const res = await fetch("/api/clientes/geocodificar", { method: "POST" });
                  const data = await res.json();
                  if (!data.ok) { setGeocodeMsg(`❌ Erro: ${data.error}`); break; }
                  totalResolvidos += data.resolvidos;
                  totalFalhas += data.falhas;
                  restantes = data.restantes;
                  setGeocodeMsg(`🌐 Processando... ${totalResolvidos} geocodificados, ${restantes} restantes`);
                  if (data.lote === 0) break;
                } while (restantes > 0);
                
                if (totalResolvidos === 0 && totalFalhas === 0) {
                  setGeocodeMsg(`✅ Todos os clientes já foram geocodificados.`);
                } else {
                  setGeocodeMsg(`✅ Concluído: ${totalResolvidos} localizados, ${totalFalhas} não encontrados`);
                }
                loadClients();
              } finally {
                setIsGeocoding(false);
              }
            }}
          >
            {isGeocoding
              ? <Loader2 className="size-4 mr-2 animate-spin" />
              : <Globe className="size-4 mr-2" />}
            {isGeocoding ? "Geocodificando..." : "Geocodificar Pendentes"}
          </Button>

          <Dialog open={open} onOpenChange={(v) => {
            setOpen(v);
            if (!v) { setEditingClient(null); reset({ nome: "", endereco: "", lat: undefined, lng: undefined }); }
          }}>
            <DialogTrigger render={<Button className="bg-orange-600 hover:bg-orange-700 text-white" />}>
              <Plus className="size-4 mr-2" /> Novo Cliente
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>{editingClient ? "Editar Cliente" : "Cadastrar Novo Cliente"}</DialogTitle>
                <DialogDescription>Insira os dados do cliente e as coordenadas para a rota.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Nome</label>
                  <Input {...register("nome")} placeholder="Ex: Cliente A" />
                  {errors.nome && <p className="text-sm text-destructive mt-1">{errors.nome.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Endereço</label>
                  <Input {...register("endereco")} placeholder="Ex: Av. Paulista, 1000" />
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="text-sm font-medium">Coordenadas</span>
                  <Dialog open={mapOpen} onOpenChange={setMapOpen}>
                    <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
                      <Globe className="size-4 mr-2" /> Selecionar no Mapa
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[800px] w-[90vw]">
                      <DialogHeader>
                        <DialogTitle>Selecionar localização</DialogTitle>
                        <DialogDescription>Clique no mapa para definir a posição do cliente.</DialogDescription>
                      </DialogHeader>
                      <LocationPickerMap
                        onLocationSelect={(loc) => {
                          setValue("lat", loc.lat);
                          setValue("lng", loc.lng);
                          setMapOpen(false);
                        }}
                        defaultLocation={
                          watch("lat") && watch("lng")
                            ? { lat: Number(watch("lat")), lng: Number(watch("lng")) }
                            : undefined
                        }
                      />
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Latitude</label>
                    <Input type="number" step="any" {...register("lat")} placeholder="-23.55052" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Longitude</label>
                    <Input type="number" step="any" {...register("lng")} placeholder="-46.633308" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                  <Button type="submit" className="bg-orange-600 hover:bg-orange-700 text-white">
                    {editingClient ? "Salvar Alterações" : "Salvar Cliente"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {geocodeMsg && (
        <div className={`text-sm px-4 py-2.5 rounded-xl font-medium ${geocodeMsg.startsWith('✅') ? 'bg-green-50 text-green-700 border border-green-200' : geocodeMsg.startsWith('❌') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
          {geocodeMsg}
        </div>
      )}

      {/* ── Cards Totalizadores ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Users} label="Total de Clientes" value={stats.total}
          sub={`${filtered.length} exibidos`}
          color="bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400"
        />
        <StatCard
          icon={CheckCircle2} label="Com Localização" value={stats.comCoords}
          sub="lat/lng definidos"
          color="bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400"
        />
        <StatCard
          icon={AlertCircle} label="Sem Localização" value={stats.semCoords}
          sub="sem lat/lng"
          color="bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400"
        />
        <StatCard
          icon={Map} label="Vinculados ao ERP" value={stats.comErp}
          sub="com código ERP"
          color="bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
        />
      </div>

      {/* ── Busca e Filtros ── */}
      <div className="rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 space-y-3 shadow">
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-400 pointer-events-none" />
            <input
              value={filtros.texto}
              onChange={(e) => setFiltros((f) => ({ ...f, texto: e.target.value }))}
              placeholder="Buscar por nome, endereço ou código ERP..."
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
              <span className="ml-1 rounded-full bg-white/30 dark:bg-zinc-700 px-1.5 text-xs">{chips.length}</span>
            )}
          </button>
          {hasFilters && (
            <button
              onClick={() => setFiltros(FILTROS_VAZIOS)}
              className="h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-500 hover:text-red-500 flex items-center gap-1"
            >
              <X className="size-4" /> Limpar
            </button>
          )}
        </div>

        {showFiltrosAvancados && (
          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap gap-2">
            {[
              { key: "soComCoordenadas" as const, label: "Com localização", icon: CheckCircle2, active: filtros.soComCoordenadas },
              { key: "soSemCoordenadas" as const, label: "Sem localização", icon: AlertCircle, active: filtros.soSemCoordenadas },
            ].map(({ key, label, icon: Icon, active }) => (
              <button
                key={key}
                onClick={() => setFiltros((f) => ({ ...f, [key]: !f[key] }))}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-orange-600 border-orange-600 text-white"
                    : "border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50"
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}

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
          <User className="size-12 text-zinc-300 dark:text-zinc-600 mb-4" />
          <p className="font-semibold text-zinc-500 dark:text-zinc-400">Nenhum cliente encontrado</p>
          {hasFilters && (
            <button onClick={() => setFiltros(FILTROS_VAZIOS)} className="mt-2 text-sm text-orange-500 hover:underline">
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paginated.map((client) => {
            const temCoords = !!(client.lat && client.lng);
            return (
              <div
                key={client.id}
                className="group relative overflow-hidden rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6 shadow transition-all hover:shadow-lg hover:border-orange-300 dark:hover:border-orange-700"
              >
                {/* Indicador de coordenadas */}
                <div className={cn(
                  "absolute top-0 right-0 w-1 h-full rounded-r-2xl",
                  temCoords ? "bg-green-400" : "bg-amber-300"
                )} />

                {/* Avatar + nome */}
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                    <User className="size-5" />
                  </div>
                  <div className="flex-1 min-w-0 pr-4">
                    <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-50 leading-snug line-clamp-2">
                      {client.nome}
                    </h3>
                    {client.codigoErp && (
                      <span className="inline-flex items-center gap-1 mt-1 text-xs font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded">
                        {client.codigoErp}
                      </span>
                    )}
                  </div>
                </div>

                {/* Endereço */}
                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1">
                  <div className="flex items-start gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <MapPin className="size-3.5 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">
                      {[client.endereco, client.bairro, client.cidade ? `${client.cidade}${client.estado ? ` - ${client.estado}` : ''}` : client.estado, client.cep].filter(Boolean).join(", ") || "Sem endereço"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <Globe className="size-3.5 shrink-0 text-zinc-400" />
                    {temCoords ? (
                      <span className="text-green-600 dark:text-green-400 font-medium">
                        {Number(client.lat).toFixed(4)}, {Number(client.lng).toFixed(4)}
                      </span>
                    ) : (
                      <span className="text-amber-500 italic">Sem coordenadas</span>
                    )}
                  </div>
                </div>

                {/* Ação hover */}
                <div className="absolute top-4 right-5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost" size="icon-sm" className="h-7 w-7"
                    onClick={() => router.push(`/cadastros/clientes/${client.id}`)}
                  >
                    <Eye className="size-3.5 text-zinc-500" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Paginação ── */}
      <div className="flex justify-between items-center border-t pt-4">
        <p className="text-sm text-zinc-500">
          {filtered.length === 0
            ? "Nenhum resultado"
            : `${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filtered.length)} de ${filtered.length} cliente${filtered.length !== 1 ? "s" : ""}`
          }
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm"
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}>Anterior</Button>
          <Button variant="outline" size="sm"
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages || filtered.length === 0}>Próximo</Button>
        </div>
      </div>
    </div>
  );
}
