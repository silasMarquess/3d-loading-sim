"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Database, Server, CheckCircle2, AlertCircle, ChevronRight, ChevronLeft, Loader2, Plug, Table2, Settings2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type TipoBanco = "sqlserver" | "postgresql" | "mysql" | "oracle" | "firebird";

const BANCOS: { value: TipoBanco; label: string; porta: number; icon: string }[] = [
  { value: "sqlserver",  label: "SQL Server",  porta: 1433, icon: "🪟" },
  { value: "postgresql", label: "PostgreSQL",  porta: 5432, icon: "🐘" },
  { value: "mysql",      label: "MySQL",       porta: 3306, icon: "🐬" },
  { value: "oracle",     label: "Oracle",      porta: 1521, icon: "🔴" },
  { value: "firebird",   label: "Firebird",    porta: 3050, icon: "🔥" },
];

const STEPS = ["Conexão", "Pedidos", "Itens", "Configurar"];

interface Creds { tipoBanco: TipoBanco; host: string; porta: number; database: string; usuario: string; senha: string; }
interface ColSelect { tabela: string; colunaId: string; colunaData: string; colunaStatus: string; colunaClienteId: string; colunaClienteNome: string; colunaObservacao: string; }
interface ItensSelect { tabela: string; fkPedido: string; colunaProdutoCodigo: string; colunaProdutoDescricao: string; colunaQuantidade: string; colunaOrdemEntrega: string; }
interface SyncCfg { nome: string; filtroStatus: string[]; interval: number; }

function StepIndicator({ step, current }: { step: number; current: number }) {
  const done = current > step;
  const active = current === step;
  return (
    <div className="flex items-center gap-2">
      <div className={cn(
        "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all",
        done ? "bg-orange-500 text-white" : active ? "bg-orange-100 text-orange-600 border-2 border-orange-500" : "bg-zinc-100 text-zinc-400"
      )}>
        {done ? <CheckCircle2 className="size-4" /> : step + 1}
      </div>
      <span className={cn("text-sm font-medium hidden sm:block", active ? "text-orange-600" : done ? "text-zinc-700" : "text-zinc-400")}>
        {STEPS[step]}
      </span>
    </div>
  );
}

function FieldSelect({ label, value, onChange, options, required }: { label: string; value: string; onChange: (v: string) => void; options: string[]; required?: boolean }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-zinc-600 mb-1">{label}{required && <span className="text-red-400 ml-1">*</span>}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 focus:outline-none focus:ring-2 focus:ring-orange-400">
        <option value="">— selecionar —</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

export default function NovaConexaoPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [testStatus, setTestStatus] = React.useState<"idle" | "ok" | "error">("idle");
  const [testMsg, setTestMsg] = React.useState("");
  const [tabelas, setTabelas] = React.useState<string[]>([]);
  const [colsPedidos, setColsPedidos] = React.useState<string[]>([]);
  const [colsItens, setColsItens] = React.useState<string[]>([]);
  const [error, setError] = React.useState("");

  const [creds, setCreds] = React.useState<Creds>({ tipoBanco: "sqlserver", host: "", porta: 1433, database: "", usuario: "", senha: "" });
  const [ped, setPed] = React.useState<ColSelect>({ tabela: "", colunaId: "", colunaData: "", colunaStatus: "", colunaClienteId: "", colunaClienteNome: "", colunaObservacao: "" });
  const [itens, setItens] = React.useState<ItensSelect>({ tabela: "", fkPedido: "", colunaProdutoCodigo: "", colunaProdutoDescricao: "", colunaQuantidade: "", colunaOrdemEntrega: "" });
  const [cfg, setCfg] = React.useState<SyncCfg>({ nome: "", filtroStatus: [], interval: 15 });
  const [novoStatus, setNovoStatus] = React.useState("");

  // Carrega tabelas após teste bem-sucedido
  async function fetchTabelas() {
    const res = await fetch("/api/conexoes/schema", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(creds) });
    const data = await res.json();
    if (data.tabelas) setTabelas(data.tabelas);
  }

  // Carrega colunas de uma tabela
  async function fetchColunas(tabela: string, target: "ped" | "itens") {
    const res = await fetch("/api/conexoes/schema", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...creds, tabela }) });
    const data = await res.json();
    const cols = (data.colunas ?? []).map((c: { name: string }) => c.name);
    if (target === "ped") setColsPedidos(cols);
    else setColsItens(cols);
  }

  async function handleTest() {
    setLoading(true); setTestStatus("idle"); setTestMsg("");
    try {
      const res = await fetch("/api/conexoes/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(creds) });
      const data = await res.json();
      if (data.ok) { setTestStatus("ok"); setTestMsg(data.message); await fetchTabelas(); }
      else { setTestStatus("error"); setTestMsg(data.error); }
    } catch { setTestStatus("error"); setTestMsg("Erro de rede"); }
    finally { setLoading(false); }
  }

  async function handleSave() {
    setLoading(true); setError("");
    try {
      const body = {
        nome: cfg.nome || `ERP ${creds.tipoBanco} - ${creds.host}`,
        tipoBanco: creds.tipoBanco,
        host: creds.host, porta: creds.porta, database: creds.database,
        usuario: creds.usuario, senha: creds.senha,
        mapeamentoColunas: {
          pedidos: { tabela: ped.tabela, colunas: { id: ped.colunaId, data: ped.colunaData, status: ped.colunaStatus || undefined, clienteId: ped.colunaClienteId || undefined, clienteNome: ped.colunaClienteNome || undefined, observacao: ped.colunaObservacao || undefined } },
          itens: { tabela: itens.tabela, fkPedido: itens.fkPedido, colunas: { produtoCodigo: itens.colunaProdutoCodigo, produtoDescricao: itens.colunaProdutoDescricao || undefined, quantidade: itens.colunaQuantidade, ordemEntrega: itens.colunaOrdemEntrega || undefined } },
          filtroStatus: cfg.filtroStatus,
        },
        filtroStatus: cfg.filtroStatus,
        syncIntervalMinutos: cfg.interval,
      };
      const res = await fetch("/api/conexoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) { const d = await res.json(); setError(d.error ?? "Erro ao salvar"); return; }
      router.push("/conexoes");
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-full bg-zinc-100 p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <div className="rounded-xl bg-orange-500 p-2"><Plug className="size-5 text-white" /></div>
            <h1 className="text-2xl font-bold text-zinc-900">Nova Conexão ERP</h1>
          </div>
          <p className="text-zinc-500 text-sm">Configure a conexão ao banco de dados do seu ERP para importar pedidos automaticamente.</p>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-2 mb-8 bg-white rounded-2xl p-4 shadow-sm border border-zinc-200">
          {STEPS.map((_, i) => (
            <React.Fragment key={i}>
              <StepIndicator step={i} current={step} />
              {i < STEPS.length - 1 && <div className={cn("flex-1 h-0.5 rounded", step > i ? "bg-orange-400" : "bg-zinc-200")} />}
            </React.Fragment>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 p-6">

          {/* ── Passo 0: Credenciais ── */}
          {step === 0 && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 mb-4"><Server className="size-5 text-orange-500" /><h2 className="font-bold text-zinc-800">Credenciais do Banco</h2></div>
              {/* Tipo banco */}
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-2">Tipo de Banco *</label>
                <div className="grid grid-cols-5 gap-2">
                  {BANCOS.map(b => (
                    <button key={b.value} onClick={() => setCreds(c => ({ ...c, tipoBanco: b.value, porta: b.porta }))}
                      className={cn("flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-xs font-medium transition-all",
                        creds.tipoBanco === b.value ? "border-orange-500 bg-orange-50 text-orange-700" : "border-zinc-200 hover:border-zinc-300 text-zinc-600")}>
                      <span className="text-xl">{b.icon}</span>{b.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* SQL Server opção legado */}
              {creds.tipoBanco === "sqlserver" && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-700">
                  💡 Para SQL Server 2008/2012 legado: será usado <strong>encrypt: false</strong> e <strong>trustServerCertificate: true</strong> automaticamente.
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><label className="block text-xs font-semibold text-zinc-600 mb-1">Host / IP *</label><Input value={creds.host} onChange={e => setCreds(c => ({ ...c, host: e.target.value }))} placeholder="192.168.1.50 ou servidor\INSTANCIA" /></div>
                <div><label className="block text-xs font-semibold text-zinc-600 mb-1">Porta *</label><Input type="number" value={creds.porta} onChange={e => setCreds(c => ({ ...c, porta: Number(e.target.value) }))} /></div>
                <div><label className="block text-xs font-semibold text-zinc-600 mb-1">Database *</label><Input value={creds.database} onChange={e => setCreds(c => ({ ...c, database: e.target.value }))} placeholder="ERP_PRODUCAO" /></div>
                <div><label className="block text-xs font-semibold text-zinc-600 mb-1">Usuário *</label><Input value={creds.usuario} onChange={e => setCreds(c => ({ ...c, usuario: e.target.value }))} placeholder="sa" /></div>
                <div><label className="block text-xs font-semibold text-zinc-600 mb-1">Senha *</label><Input type="password" value={creds.senha} onChange={e => setCreds(c => ({ ...c, senha: e.target.value }))} /></div>
              </div>
              <Button onClick={handleTest} disabled={loading || !creds.host || !creds.database || !creds.usuario || !creds.senha}
                style={{ backgroundColor: '#f97316', color: 'white' }} className="w-full hover:bg-orange-600">
                {loading ? <><Loader2 className="size-4 mr-2 animate-spin" />Testando...</> : <><Play className="size-4 mr-2" />Testar Conexão</>}
              </Button>
              {testStatus === "ok" && <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3"><CheckCircle2 className="size-4 shrink-0" />{testMsg}</div>}
              {testStatus === "error" && <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"><AlertCircle className="size-4 shrink-0" />{testMsg}</div>}
            </div>
          )}

          {/* ── Passo 1: Tabela Pedidos ── */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4"><Table2 className="size-5 text-orange-500" /><h2 className="font-bold text-zinc-800">Tabela de Pedidos (Cabeçalho)</h2></div>
              <FieldSelect label="Qual tabela contém os pedidos?" value={ped.tabela} required onChange={v => { setPed(p => ({ ...p, tabela: v })); if (v) fetchColunas(v, "ped"); }} options={tabelas} />
              {ped.tabela && <>
                <div className="grid grid-cols-2 gap-4">
                  <FieldSelect label="ID do pedido" value={ped.colunaId} onChange={v => setPed(p => ({ ...p, colunaId: v }))} options={colsPedidos} required />
                  <FieldSelect label="Data do pedido" value={ped.colunaData} onChange={v => setPed(p => ({ ...p, colunaData: v }))} options={colsPedidos} required />
                  <FieldSelect label="Status do pedido" value={ped.colunaStatus} onChange={v => setPed(p => ({ ...p, colunaStatus: v }))} options={colsPedidos} />
                  <FieldSelect label="Código do cliente" value={ped.colunaClienteId} onChange={v => setPed(p => ({ ...p, colunaClienteId: v }))} options={colsPedidos} />
                  <FieldSelect label="Nome do cliente" value={ped.colunaClienteNome} onChange={v => setPed(p => ({ ...p, colunaClienteNome: v }))} options={colsPedidos} />
                  <FieldSelect label="Observação (opcional)" value={ped.colunaObservacao} onChange={v => setPed(p => ({ ...p, colunaObservacao: v }))} options={colsPedidos} />
                </div>
              </>}
            </div>
          )}

          {/* ── Passo 2: Tabela Itens ── */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4"><Table2 className="size-5 text-orange-500" /><h2 className="font-bold text-zinc-800">Tabela de Itens do Pedido</h2></div>
              <FieldSelect label="Qual tabela contém os itens?" value={itens.tabela} required onChange={v => { setItens(i => ({ ...i, tabela: v })); if (v) fetchColunas(v, "itens"); }} options={tabelas} />
              {itens.tabela && (
                <div className="grid grid-cols-2 gap-4">
                  <FieldSelect label="FK que liga ao pedido" value={itens.fkPedido} onChange={v => setItens(i => ({ ...i, fkPedido: v }))} options={colsItens} required />
                  <FieldSelect label="Código do produto" value={itens.colunaProdutoCodigo} onChange={v => setItens(i => ({ ...i, colunaProdutoCodigo: v }))} options={colsItens} required />
                  <FieldSelect label="Descrição do produto" value={itens.colunaProdutoDescricao} onChange={v => setItens(i => ({ ...i, colunaProdutoDescricao: v }))} options={colsItens} />
                  <FieldSelect label="Quantidade" value={itens.colunaQuantidade} onChange={v => setItens(i => ({ ...i, colunaQuantidade: v }))} options={colsItens} required />
                  <FieldSelect label="Ordem de entrega (opcional)" value={itens.colunaOrdemEntrega} onChange={v => setItens(i => ({ ...i, colunaOrdemEntrega: v }))} options={colsItens} />
                </div>
              )}
            </div>
          )}

          {/* ── Passo 3: Configuração ── */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 mb-4"><Settings2 className="size-5 text-orange-500" /><h2 className="font-bold text-zinc-800">Configuração da Sincronização</h2></div>
              <div><label className="block text-xs font-semibold text-zinc-600 mb-1">Nome da conexão *</label><Input value={cfg.nome} onChange={e => setCfg(c => ({ ...c, nome: e.target.value }))} placeholder={`ERP ${creds.tipoBanco} — ${creds.host}`} /></div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">Sincronizar a cada</label>
                <div className="flex gap-2">
                  {[5, 10, 15, 30, 60].map(m => (
                    <button key={m} onClick={() => setCfg(c => ({ ...c, interval: m }))}
                      className={cn("px-4 py-2 rounded-lg text-sm font-medium border-2 transition-all",
                        cfg.interval === m ? "border-orange-500 bg-orange-50 text-orange-700" : "border-zinc-200 text-zinc-600 hover:border-zinc-300")}>
                      {m < 60 ? `${m} min` : "1 hora"}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-2">Importar apenas pedidos com status</label>
                <div className="flex gap-2 flex-wrap">
                  {cfg.filtroStatus.map(s => (
                    <span key={s} className="flex items-center gap-1 bg-orange-100 text-orange-700 text-xs font-medium px-3 py-1 rounded-full">
                      {s}<button onClick={() => setCfg(c => ({ ...c, filtroStatus: c.filtroStatus.filter(x => x !== s) }))} className="ml-1 hover:text-red-600">×</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <Input value={novoStatus} onChange={e => setNovoStatus(e.target.value.toUpperCase())} placeholder="Ex: APROVADO" className="flex-1" onKeyDown={e => { if (e.key === "Enter" && novoStatus.trim()) { setCfg(c => ({ ...c, filtroStatus: [...c.filtroStatus, novoStatus.trim()] })); setNovoStatus(""); }}} />
                  <Button variant="outline" onClick={() => { if (novoStatus.trim()) { setCfg(c => ({ ...c, filtroStatus: [...c.filtroStatus, novoStatus.trim()] })); setNovoStatus(""); }}}>+ Adicionar</Button>
                </div>
                <p className="text-xs text-zinc-400 mt-1">Deixe vazio para importar todos os status. Pressione Enter para adicionar.</p>
              </div>
              {/* Resumo */}
              <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-1 text-sm">
                <p className="font-semibold text-zinc-700 mb-2">📋 Resumo da configuração</p>
                <p className="text-zinc-600"><span className="font-medium">Banco:</span> {creds.tipoBanco} em {creds.host}:{creds.porta}/{creds.database}</p>
                <p className="text-zinc-600"><span className="font-medium">Tabela pedidos:</span> {ped.tabela} (ID: {ped.colunaId}, Data: {ped.colunaData})</p>
                <p className="text-zinc-600"><span className="font-medium">Tabela itens:</span> {itens.tabela} (FK: {itens.fkPedido}, Produto: {itens.colunaProdutoCodigo})</p>
                <p className="text-zinc-600"><span className="font-medium">Sync:</span> a cada {cfg.interval} min</p>
                {cfg.filtroStatus.length > 0 && <p className="text-zinc-600"><span className="font-medium">Status:</span> {cfg.filtroStatus.join(", ")}</p>}
              </div>
              {error && <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"><AlertCircle className="size-4 shrink-0" />{error}</div>}
            </div>
          )}

          {/* Nav buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t border-zinc-100">
            <Button variant="outline" onClick={() => step > 0 ? setStep(s => s - 1) : router.back()} className="gap-2">
              <ChevronLeft className="size-4" />{step === 0 ? "Cancelar" : "Voltar"}
            </Button>
            {step < 3 ? (
              <Button onClick={() => setStep(s => s + 1)}
                disabled={
                  (step === 0 && testStatus !== "ok") ||
                  (step === 1 && (!ped.tabela || !ped.colunaId || !ped.colunaData)) ||
                  (step === 2 && (!itens.tabela || !itens.fkPedido || !itens.colunaProdutoCodigo || !itens.colunaQuantidade))
                }
                style={{ backgroundColor: '#f97316', color: 'white' }} className="gap-2 hover:bg-orange-600">
                Próximo <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={handleSave} disabled={loading} style={{ backgroundColor: '#f97316', color: 'white' }} className="gap-2 hover:bg-orange-600">
                {loading ? <><Loader2 className="size-4 animate-spin" />Salvando...</> : <><CheckCircle2 className="size-4" />Salvar Conexão</>}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
