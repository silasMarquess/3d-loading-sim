"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";

function VerificarEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const empresaId = searchParams.get("id") ?? "";

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  function handleDigitChange(index: number, value: string) {
    const char = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = char;
    setDigits(next);
    setError(null);
    if (char && index < 5) refs.current[index + 1]?.focus();
    if (char && index === 5 && next.every((d) => d)) submitCode(next.join(""));
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) refs.current[index - 1]?.focus();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(""));
      refs.current[5]?.focus();
      submitCode(pasted);
    }
  }

  async function submitCode(code: string) {
    if (!empresaId) { setError("ID da empresa não encontrado."); return; }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresaId, codigo: code }),
      });
      const json = await res.json();
      if (res.ok) {
        setSuccess(true);
        setTimeout(() => { router.push("/"); router.refresh(); }, 1500);
        return;
      }
      setError(json.error ?? "Código inválido.");
      setDigits(["", "", "", "", "", ""]);
      refs.current[0]?.focus();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (!empresaId || resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/reenviar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresaId }),
      });
      if (res.ok) {
        setResendCooldown(60);
        setDigits(["", "", "", "", "", ""]);
        refs.current[0]?.focus();
      } else {
        const json = await res.json();
        setError(json.error);
      }
    } finally {
      setIsResending(false);
    }
  }

  return (
    <div style={{ width: "100%", maxWidth: 420 }}>

      {/* Logo acima do card */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: 44, height: 44, borderRadius: 12,
          background: "linear-gradient(135deg, #ea580c, #c2410c)", marginBottom: 12,
        }}>
          <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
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

        {/* Corpo */}
        <div style={{ padding: "32px 32px 28px" }}>
          <div style={{ marginBottom: 24 }}>
            <h1 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: "0 0 3px" }}>
              Verifique seu e-mail
            </h1>
            <p style={{ fontSize: 13, color: "#64748b", margin: 0, lineHeight: 1.5 }}>
              Enviamos um código de <strong style={{ color: "#374151" }}>6 dígitos</strong> para o seu e-mail.{" "}
              <span style={{ color: "#94a3b8" }}>Válido por 15 minutos.</span>
            </p>
          </div>

          {/* Inputs de dígito */}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginBottom: 20 }}>
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { refs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onPaste={i === 0 ? handlePaste : undefined}
                disabled={isSubmitting || success}
                style={{
                  width: 48,
                  height: 56,
                  textAlign: "center",
                  fontSize: 22,
                  fontWeight: 700,
                  border: `2px solid ${success ? "#22c55e" : error ? "#ef4444" : digit ? "#ea580c" : "#e2e8f0"}`,
                  borderRadius: 10,
                  color: success ? "#16a34a" : "#0f172a",
                  background: success ? "#f0fdf4" : digit ? "#fff7ed" : "#f8fafc",
                  outline: "none",
                  transition: "all 0.15s",
                  boxShadow: digit && !success && !error ? "0 0 0 3px rgba(234,88,12,0.1)" : "none",
                  opacity: isSubmitting || success ? 0.7 : 1,
                  cursor: isSubmitting || success ? "not-allowed" : "text",
                }}
              />
            ))}
          </div>

          {/* Estado de verificando */}
          {isSubmitting && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#64748b", fontSize: 13, marginBottom: 12 }}>
              <Loader2 size={14} className="animate-spin" style={{ color: "#ea580c" }} />
              Verificando...
            </div>
          )}

          {/* Sucesso */}
          {success && (
            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "10px 14px", color: "#16a34a", fontSize: 13, fontWeight: 600, textAlign: "center", marginBottom: 12 }}>
              ✅ E-mail verificado! Redirecionando...
            </div>
          )}

          {/* Erro */}
          {error && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#dc2626", fontSize: 13, textAlign: "center", marginBottom: 12 }}>
              ⚠ {error}
            </div>
          )}

          {/* Reenviar */}
          <div style={{ textAlign: "center" }}>
            <p style={{ fontSize: 13, color: "#94a3b8", margin: "0 0 8px" }}>Não recebeu o código?</p>
            <button
              onClick={handleResend}
              disabled={resendCooldown > 0 || isResending}
              style={{
                background: "none",
                border: "none",
                cursor: resendCooldown > 0 || isResending ? "not-allowed" : "pointer",
                color: resendCooldown > 0 || isResending ? "#94a3b8" : "#ea580c",
                fontWeight: 700,
                fontSize: 13,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: 0,
                opacity: resendCooldown > 0 || isResending ? 0.6 : 1,
                transition: "color 0.15s",
              }}
            >
              <RefreshCw size={13} className={isResending ? "animate-spin" : ""} />
              {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : "Reenviar código"}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: "16px 32px 22px", background: "#f8fafc", borderTop: "1px solid #f1f5f9", textAlign: "center" }}>
          <Link
            href="/cadastro"
            style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#64748b", fontSize: 13, textDecoration: "none", fontWeight: 500 }}
          >
            <ArrowLeft size={13} /> Voltar ao cadastro
          </Link>
          <p style={{ fontSize: 11, color: "#94a3b8", margin: "8px 0 0" }}>
            © {new Date().getFullYear()} 3D-Loading
          </p>
        </div>
      </div>
    </div>
  );
}

export default function VerificarEmailPage() {
  return (
    <Suspense fallback={<div style={{ textAlign: "center", padding: 20 }}>Carregando...</div>}>
      <VerificarEmailContent />
    </Suspense>
  );
}
