"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";

// ─── Schemas ───────────────────────────────────────────────────────────────────

const step1Schema = z.object({
  nomeFantasia: z.string().min(2, "Nome fantasia obrigatório"),
  razaoSocial: z.string().min(2, "Razão social obrigatória"),
  cnpj: z.string().min(14, "CNPJ inválido"),
  setor: z.enum(
    ["moveis", "colchoes", "eletronicos", "alimentos", "farmaceutico", "textil", "outros"] as const,
    "Selecione o setor"
  ),
});

const step2Schema = z.object({
  cep: z.string().min(8, "CEP inválido"),
  rua: z.string().min(2, "Rua obrigatória"),
  numero: z.string().min(1, "Número obrigatório"),
  cidade: z.string().min(2, "Cidade obrigatória"),
  estado: z.string().length(2, "Use a sigla UF (ex: SP)"),
});

const step3Schema = z
  .object({
    email: z.string().email("E-mail inválido"),
    senha: z.string().min(8, "Mínimo 8 caracteres"),
    confirmarSenha: z.string(),
  })
  .refine((d) => d.senha === d.confirmarSenha, {
    message: "As senhas não coincidem",
    path: ["confirmarSenha"],
  });

const fullSchema = step1Schema
  .merge(step2Schema)
  .merge(z.object({ email: z.string().email(), senha: z.string().min(8), confirmarSenha: z.string() }));

type CadastroForm = z.infer<typeof fullSchema>;

// ─── Dados ────────────────────────────────────────────────────────────────────

const SETORES = [
  { value: "moveis", label: "Móveis e Estofados" },
  { value: "colchoes", label: "Colchões e Cama" },
  { value: "eletronicos", label: "Eletrônicos" },
  { value: "alimentos", label: "Alimentos" },
  { value: "farmaceutico", label: "Farmacêutico" },
  { value: "textil", label: "Têxtil" },
  { value: "outros", label: "Outros" },
];

const STEPS = ["Empresa", "Endereço", "Acesso"];

function formatCNPJ(v: string) {
  return v.replace(/\D/g, "").slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function formatCEP(v: string) {
  return v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}

function getStrength(p: string): { level: number; label: string; color: string } {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p)) s++;
  if (/[0-9]/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  const map = [
    { level: 0, label: "", color: "" },
    { level: 1, label: "Fraca", color: "#ef4444" },
    { level: 2, label: "Razoável", color: "#f59e0b" },
    { level: 3, label: "Boa", color: "#3b82f6" },
    { level: 4, label: "Forte", color: "#22c55e" },
  ];
  return map[s] ?? map[0];
}

// ─── Estilos base ─────────────────────────────────────────────────────────────

const baseInput: React.CSSProperties = {
  width: "100%",
  height: 44,
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  padding: "0 14px",
  fontSize: 14,
  color: "#1e293b",
  background: "#f8fafc",
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.15s, box-shadow 0.15s",
};

const onFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
  e.target.style.borderColor = "#ea580c";
  e.target.style.boxShadow = "0 0 0 3px rgba(234,88,12,0.12)";
  e.target.style.background = "#fff";
};
const onBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
  e.target.style.borderColor = "#e2e8f0";
  e.target.style.boxShadow = "none";
  e.target.style.background = "#f8fafc";
};

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
      {children}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p style={{ color: "#ef4444", fontSize: 12, marginTop: 5 }}>⚠ {message}</p>;
}

// ─── Página ───────────────────────────────────────────────────────────────────

export default function CadastroPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loadingCep, setLoadingCep] = useState(false);

  const {
    register,
    handleSubmit,
    trigger,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CadastroForm>({ resolver: zodResolver(fullSchema), mode: "onChange" });

  const pwd = watch("senha") ?? "";
  const strength = getStrength(pwd);

  async function handleCepBlur(raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setLoadingCep(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const d = await r.json();
      if (!d.erro) {
        setValue("rua", d.logradouro ?? "");
        setValue("cidade", d.localidade ?? "");
        setValue("estado", d.uf ?? "");
      }
    } catch {/* silent */} finally { setLoadingCep(false); }
  }

  async function next() {
    const fields =
      step === 0
        ? (["nomeFantasia", "razaoSocial", "cnpj", "setor"] as const)
        : (["cep", "rua", "numero", "cidade", "estado"] as const);
    if (await trigger(fields)) setStep((s) => s + 1);
  }

  async function onSubmit(data: CadastroForm) {
    setServerError(null);
    const res = await fetch("/api/auth/cadastro", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (res.ok) { router.push(`/verificar-email?id=${json.empresaId}`); return; }
    setServerError(json.error ?? "Erro ao cadastrar. Tente novamente.");
  }

  return (
    <div style={{ width: "100%", maxWidth: 520 }}>

      {/* Logo acima do card */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 44, height: 44, borderRadius: 12,
          background: "linear-gradient(135deg, #ea580c, #c2410c)", marginBottom: 12,
        }}>
          <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", letterSpacing: "-0.2px" }}>3D-Loading</div>
        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>Gestão de Cubagem</div>
      </div>

      {/* Card */}
      <div style={{
        background: "#ffffff",
        borderRadius: 16,
        boxShadow: "0 0 0 1px rgba(0,0,0,0.06), 0 8px 32px rgba(0,0,0,0.18)",
        overflow: "hidden",
      }}>

        {/* Título + Stepper */}
        <div style={{ padding: "28px 32px 0" }}>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: "0 0 3px" }}>Cadastrar empresa</h1>
            <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>Preencha os dados em 3 etapas simples</p>
          </div>

          {/* Stepper */}
          <div style={{ display: "flex", alignItems: "center", marginBottom: 24 }}>
            {STEPS.map((label, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", flex: i < STEPS.length - 1 ? 1 : "none" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{
                    width: 30, height: 30, borderRadius: "50%", display: "flex",
                    alignItems: "center", justifyContent: "center",
                    fontSize: 12, fontWeight: 700,
                    background: i < step ? "#ea580c" : i === step ? "linear-gradient(135deg,#ea580c,#c2410c)" : "#f1f5f9",
                    color: i <= step ? "#fff" : "#94a3b8",
                    transition: "all 0.2s",
                  }}>
                    {i < step ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} style={{ width: 14, height: 14 }}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : i + 1}
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 600, color: i <= step ? "#ea580c" : "#94a3b8", whiteSpace: "nowrap" }}>
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div style={{
                    flex: 1, height: 2, margin: "0 8px", marginBottom: 14, borderRadius: 2,
                    background: i < step ? "#ea580c" : "#e2e8f0",
                    transition: "background 0.3s",
                  }} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)}>
          <div style={{ padding: "0 32px 24px", display: "flex", flexDirection: "column", gap: 16 }}>

            {/* ── Step 1: Empresa ── */}
            {step === 0 && (<>
              <div>
                <Label>Nome Fantasia *</Label>
                <input {...register("nomeFantasia")} placeholder="Ex: Móveis Atalas" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                <FieldError message={errors.nomeFantasia?.message} />
              </div>
              <div>
                <Label>Razão Social *</Label>
                <input {...register("razaoSocial")} placeholder="Ex: Móveis Atalas Ltda" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                <FieldError message={errors.razaoSocial?.message} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <Label>CNPJ *</Label>
                  <input
                    {...register("cnpj")}
                    placeholder="00.000.000/0000-00"
                    style={baseInput}
                    onChange={(e) => setValue("cnpj", formatCNPJ(e.target.value))}
                    onFocus={onFocus} onBlur={onBlur}
                  />
                  <FieldError message={errors.cnpj?.message} />
                </div>
                <div>
                  <Label>Setor *</Label>
                  <select
                    {...register("setor")}
                    defaultValue=""
                    style={{ ...baseInput, cursor: "pointer" }}
                    onFocus={onFocus} onBlur={onBlur}
                  >
                    <option value="" disabled>Selecione...</option>
                    {SETORES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                  <FieldError message={errors.setor?.message} />
                </div>
              </div>
            </>)}

            {/* ── Step 2: Endereço ── */}
            {step === 1 && (<>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <Label>CEP * {loadingCep && <span style={{ color: "#ea580c", fontWeight: 400 }}>Buscando...</span>}</Label>
                  <input
                    {...register("cep")}
                    placeholder="00000-000"
                    style={baseInput}
                    onChange={(e) => setValue("cep", formatCEP(e.target.value))}
                    onBlur={(e) => { onBlur(e); handleCepBlur(e.target.value); }}
                    onFocus={onFocus}
                  />
                  <FieldError message={errors.cep?.message} />
                </div>
                <div>
                  <Label>Número *</Label>
                  <input {...register("numero")} placeholder="Ex: 123" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                  <FieldError message={errors.numero?.message} />
                </div>
              </div>
              <div>
                <Label>Rua / Logradouro *</Label>
                <input {...register("rua")} placeholder="Ex: Rua das Flores" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                <FieldError message={errors.rua?.message} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 12 }}>
                <div>
                  <Label>Cidade *</Label>
                  <input {...register("cidade")} placeholder="Ex: São Paulo" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                  <FieldError message={errors.cidade?.message} />
                </div>
                <div>
                  <Label>UF *</Label>
                  <input
                    {...register("estado")}
                    placeholder="SP"
                    maxLength={2}
                    style={{ ...baseInput, textTransform: "uppercase" }}
                    onFocus={onFocus} onBlur={onBlur}
                  />
                  <FieldError message={errors.estado?.message} />
                </div>
              </div>
            </>)}

            {/* ── Step 3: Acesso ── */}
            {step === 2 && (<>
              <div>
                <Label>E-mail de acesso *</Label>
                <input {...register("email")} type="email" placeholder="empresa@email.com.br" style={baseInput} onFocus={onFocus} onBlur={onBlur} />
                <FieldError message={errors.email?.message} />
              </div>
              <div>
                <Label>Senha *</Label>
                <div style={{ position: "relative" }}>
                  <input
                    {...register("senha")}
                    type={showPwd ? "text" : "password"}
                    placeholder="Mínimo 8 caracteres"
                    style={{ ...baseInput, paddingRight: 42 }}
                    onFocus={onFocus} onBlur={onBlur}
                  />
                  <button type="button" onClick={() => setShowPwd(v => !v)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", display: "flex", padding: 0 }}>
                    {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {/* Força da senha */}
                {pwd && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                      {[1,2,3,4].map(l => (
                        <div key={l} style={{ flex: 1, height: 3, borderRadius: 2, background: l <= strength.level ? strength.color : "#e2e8f0", transition: "background 0.3s" }} />
                      ))}
                    </div>
                    <span style={{ fontSize: 11, color: strength.color || "#94a3b8", fontWeight: 600 }}>{strength.label}</span>
                  </div>
                )}
                <FieldError message={errors.senha?.message} />
              </div>
              <div>
                <Label>Confirmar senha *</Label>
                <div style={{ position: "relative" }}>
                  <input
                    {...register("confirmarSenha")}
                    type={showConfirm ? "text" : "password"}
                    placeholder="Repita a senha"
                    style={{ ...baseInput, paddingRight: 42 }}
                    onFocus={onFocus} onBlur={onBlur}
                  />
                  <button type="button" onClick={() => setShowConfirm(v => !v)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", display: "flex", padding: 0 }}>
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <FieldError message={errors.confirmarSenha?.message} />
              </div>
              {serverError && (
                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#dc2626", fontSize: 13 }}>
                  ⚠ {serverError}
                </div>
              )}
            </>)}
          </div>

          {/* Botões de navegação */}
          <div style={{ padding: "0 32px 28px", display: "flex", gap: 10 }}>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(s => s - 1)}
                style={{
                  flex: 1, height: 44, borderRadius: 10, border: "1px solid #e2e8f0",
                  background: "#f8fafc", color: "#374151", fontWeight: 600, fontSize: 14,
                  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                <ArrowLeft size={15} /> Voltar
              </button>
            )}
            {step < 2 ? (
              <button
                type="button"
                onClick={next}
                style={{
                  flex: 1, height: 44, borderRadius: 10, border: "none",
                  background: "linear-gradient(135deg, #ea580c, #c2410c)",
                  color: "#fff", fontWeight: 700, fontSize: 14,
                  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                Próximo <ArrowRight size={15} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  flex: 1, height: 44, borderRadius: 10, border: "none",
                  background: isSubmitting ? "#9a3412" : "linear-gradient(135deg, #ea580c, #c2410c)",
                  color: "#fff", fontWeight: 700, fontSize: 14,
                  cursor: isSubmitting ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}
              >
                {isSubmitting && <Loader2 size={15} className="animate-spin" />}
                {isSubmitting ? "Cadastrando..." : "Criar conta"}
              </button>
            )}
          </div>
        </form>

        {/* Footer */}
        <div style={{ padding: "16px 32px 22px", background: "#f8fafc", borderTop: "1px solid #f1f5f9", textAlign: "center" }}>
          <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 6px" }}>
            Já tem conta?{" "}
            <Link href="/login" style={{ color: "#ea580c", fontWeight: 700, textDecoration: "none" }}>
              Entrar agora
            </Link>
          </p>
          <p style={{ fontSize: 11, color: "#94a3b8", margin: 0 }}>
            © {new Date().getFullYear()} 3D-Loading
          </p>
        </div>
      </div>
    </div>
  );
}
