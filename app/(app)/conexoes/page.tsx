"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Plug, Play, CheckCircle2, AlertCircle, Clock, Loader2, Trash2, Power, Plus, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

const BANCO_LABEL: Record<string, string> = {
  sqlserver: "🪟 SQL Server", postgresql: "🐘 PostgreSQL",
  mysql: "🐬 MySQL", oracle: "🔴 Oracle", firebird: "🔥 Firebird",
};

interface Conexao {
  id: string; nome: string; tipoBanco: string; ativo: boolean;
  ultimaSincronizacao: string | null; syncIntervalMinutos: number;
  config: { host: string; porta: number; database: string } | null;
  mapeamentoColunas?: { entidade?: string } | null;
}

function StatusBadge({ ativo }: { ativo: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
      ativo ? "bg-green-100 text-green-700" : "bg-zinc-100 text-zinc-500")}>
      <span className={cn("w-1.5 h-1.5 rounded-full", ativo ? "bg-green-500" : "bg-zinc-400")} />
      {ativo ? "Ativa" : "Inativa"}
    </span>
  );
}

export default function ConexoesPage() {
  const [conexoes, setConexoes] = React.useState<Conexao[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [syncing, setSyncing] = React.useState<string | null>(null);
  const [syncResult, setSyncResult] = React.useState<Record<string, { ok: boolean; msg: string }>>({});

  React.useEffect(() => { fetch("/api/conexoes").then(r => r.json()).then(d => { setConexoes(Array.isArray(d) ? d : []); setLoading(false); }); }, []);

  async function handleSync(id: string) {
    setSyncing(id); setSyncResult(r => ({ ...r, [id]: { ok: false, msg: "" } }));
    const res = await fetch(`/api/conexoes/${id}/sync`, { method: "POST" });
    const data = await res.json();
    if (data.ok) {
      if (data.entidade === "pedidos") {
        setSyncResult(r => ({ ...r, [id]: { ok: true, msg: `✅ ${data.pedidosNovos} novos, ${data.pedidosIgnorados} ignorados, ${data.erros} erros` } }));
      } else {
        setSyncResult(r => ({ ...r, [id]: { ok: true, msg: `✅ ${data.inserted} inseridos, ${data.updated} atualizados, ${data.erros} erros` } }));
      }
    } else {
      setSyncResult(r => ({ ...r, [id]: { ok: false, msg: `❌ ${data.error}` } }));
    }
    setSyncing(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Tem certeza que deseja remover esta conexão? Pedidos importados não serão afetados.")) return;
    const res = await fetch(`/api/conexoes/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConexoes(c => c.filter(x => x.id !== id));
    } else {
      alert("Erro ao remover a conexão.");
    }
  }

  async function handleToggleActive(id: string, currentAtivo: boolean) {
    const novoStatus = !currentAtivo;
    const res = await fetch(`/api/conexoes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: novoStatus }),
    });
    if (res.ok) {
      setConexoes(c => c.map(x => x.id === id ? { ...x, ativo: novoStatus } : x));
    } else {
      alert("Erro ao alterar o status da conexão.");
    }
  }

  return (
    <div className="min-h-full bg-zinc-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-500 p-2"><Plug className="size-5 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Conexões ERP</h1>
              <p className="text-zinc-500 text-sm">Bancos de dados externos sincronizados</p>
            </div>
          </div>
          {!loading && conexoes.length > 0 && (
            <Button onClick={() => window.location.href = '/conexoes/nova'} style={{ backgroundColor: '#f97316', color: 'white' }} className="hover:bg-orange-600 gap-2">
              <Plus className="size-4" />Nova Conexão
            </Button>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="size-8 animate-spin text-orange-400" /></div>
        ) : conexoes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-16 text-center shadow-sm">
            <Plug className="size-12 text-zinc-300 mx-auto mb-4" />
            <h3 className="font-semibold text-zinc-600 mb-1">Nenhuma conexão configurada</h3>
            <p className="text-zinc-400 text-sm mb-6">Conecte o banco de dados do seu ERP para importar pedidos automaticamente.</p>
            <Button onClick={() => window.location.href = '/conexoes/nova'} style={{ backgroundColor: '#f97316', color: 'white' }} className="hover:bg-orange-600 gap-2">
              <Plus className="size-4" />Configurar Conexão
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {conexoes.map(c => (
              <div key={c.id} className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold text-zinc-900 truncate">{c.nome}</h3>
                      <StatusBadge ativo={c.ativo} />
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500">
                      <span className="font-semibold text-orange-600">
                        {c.mapeamentoColunas?.entidade === "clientes" ? "👥 Clientes" : 
                         c.mapeamentoColunas?.entidade === "produtos" ? "🏷️ Produtos" : "📦 Pedidos"}
                      </span>
                      <span>{BANCO_LABEL[c.tipoBanco] ?? c.tipoBanco}</span>
                      {c.config && <span>{c.config.host}:{c.config.porta}/{c.config.database}</span>}
                      <span className="flex items-center gap-1"><Clock className="size-3" />Sync a cada {c.syncIntervalMinutos} min</span>
                    </div>
                    {c.ultimaSincronizacao && (
                      <p className="text-xs text-zinc-400 mt-1">Última sync: {new Date(c.ultimaSincronizacao).toLocaleString("pt-BR")}</p>
                    )}
                    {syncResult[c.id]?.msg && (
                      <p className={cn("text-xs mt-2 font-medium", syncResult[c.id].ok ? "text-green-600" : "text-red-600")}>{syncResult[c.id].msg}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="outline" size="sm" onClick={() => handleSync(c.id)} disabled={syncing === c.id || !c.ativo} className="gap-1.5" title={!c.ativo ? "Ative a conexão para sincronizar" : ""}>
                      {syncing === c.id ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                      Sincronizar
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleToggleActive(c.id, c.ativo)} className={cn("text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100", c.ativo && "hover:text-amber-600 hover:bg-amber-50")} title={c.ativo ? "Inativar conexão" : "Ativar conexão"}>
                      <Power className="size-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => window.location.href = `/conexoes/${c.id}/editar`} className="text-zinc-400 hover:text-orange-600 hover:bg-orange-50" title="Editar conexão">
                      <Pencil className="size-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleDelete(c.id)} className="text-zinc-400 hover:text-red-600 hover:bg-red-50" title="Remover conexão">
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
