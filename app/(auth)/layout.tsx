import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        // Fundo escuro slate com glow laranja sutil no centro
        background: `
          radial-gradient(ellipse 80% 50% at 50% 60%, rgba(234,88,12,0.13) 0%, transparent 70%),
          #0f172a
        `,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Grade de pontos decorativa */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "relative", zIndex: 1, width: "100%", display: "flex", justifyContent: "center" }}>
        {children}
      </div>
    </div>
  );
}
