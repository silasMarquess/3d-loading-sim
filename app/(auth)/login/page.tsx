"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  senha: z.string().min(1, "Senha obrigatória"),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(data: LoginForm) {
    setServerError(null);
    setNeedsVerification(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: data.email, senha: data.senha }),
    });
    const json = await res.json();
    if (res.ok) { router.push("/"); router.refresh(); return; }
    if (json.requiresVerification) { setNeedsVerification(json.empresaId); return; }
    setServerError(json.error ?? "Erro ao entrar. Tente novamente.");
  }

  const inputStyle: React.CSSProperties = {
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

  return (
    <div style={{ width: "100%", maxWidth: 380 }}>
      {/* Logo mark acima do card */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 44,
          height: 44,
          borderRadius: 12,
          background: "linear-gradient(135deg, #ea580c, #c2410c)",
          marginBottom: 12,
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
        padding: "32px 32px 24px",
        boxShadow: "0 0 0 1px rgba(0,0,0,0.06), 0 8px 32px rgba(0,0,0,0.18)",
      }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: "0 0 4px" }}>Entrar na plataforma</h1>
          <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>Acesse sua conta para continuar</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* E-mail */}
          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
              E-mail
            </label>
            <input
              {...register("email")}
              type="email"
              autoComplete="email"
              placeholder="empresa@email.com.br"
              style={inputStyle}
              onFocus={(e) => { e.target.style.borderColor = "#ea580c"; e.target.style.boxShadow = "0 0 0 3px rgba(234,88,12,0.12)"; e.target.style.background = "#fff"; }}
              onBlur={(e) => { e.target.style.borderColor = "#e2e8f0"; e.target.style.boxShadow = "none"; e.target.style.background = "#f8fafc"; }}
            />
            {errors.email && <p style={{ color: "#ef4444", fontSize: 12, marginTop: 5 }}>⚠ {errors.email.message}</p>}
          </div>

          {/* Senha */}
          <div>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
              Senha
            </label>
            <div style={{ position: "relative" }}>
              <input
                {...register("senha")}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                style={{ ...inputStyle, paddingRight: 42 }}
                onFocus={(e) => { e.target.style.borderColor = "#ea580c"; e.target.style.boxShadow = "0 0 0 3px rgba(234,88,12,0.12)"; e.target.style.background = "#fff"; }}
                onBlur={(e) => { e.target.style.borderColor = "#e2e8f0"; e.target.style.boxShadow = "none"; e.target.style.background = "#f8fafc"; }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#94a3b8", display: "flex", padding: 0 }}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {errors.senha && <p style={{ color: "#ef4444", fontSize: 12, marginTop: 5 }}>⚠ {errors.senha.message}</p>}
          </div>

          {/* Erros de servidor */}
          {serverError && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#dc2626", fontSize: 13 }}>
              ⚠ {serverError}
            </div>
          )}

          {/* E-mail não verificado */}
          {needsVerification && (
            <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 10, padding: "10px 14px" }}>
              <p style={{ color: "#92400e", fontWeight: 600, fontSize: 13, margin: "0 0 2px" }}>E-mail não verificado</p>
              <Link href={`/verificar-email?id=${needsVerification}`} style={{ color: "#ea580c", fontSize: 12, fontWeight: 600 }}>
                Verificar agora →
              </Link>
            </div>
          )}

          {/* Botão */}
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              height: 44,
              borderRadius: 10,
              border: "none",
              background: isSubmitting ? "#9a3412" : "linear-gradient(135deg, #ea580c, #c2410c)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              cursor: isSubmitting ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              marginTop: 4,
              transition: "opacity 0.15s",
            }}
          >
            {isSubmitting && <Loader2 size={15} className="animate-spin" />}
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>
        </form>

        {/* Footer */}
        <div style={{ borderTop: "1px solid #f1f5f9", marginTop: 24, paddingTop: 18, textAlign: "center" }}>
          <p style={{ fontSize: 13, color: "#64748b", margin: "0 0 6px" }}>
            Não tem conta?{" "}
            <Link href="/cadastro" style={{ color: "#ea580c", fontWeight: 700, textDecoration: "none" }}>
              Cadastrar empresa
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
