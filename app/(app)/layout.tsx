import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { AppLayout } from "@/components/app-layout";

import { getEmpresaPerfil } from "@/lib/actions/empresa";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const perfil = await getEmpresaPerfil();
  const corPrimaria = perfil?.corPrimaria || "#ea580c";
  const logoUrl = perfil?.logoUrl || "";

  return (
    <div 
      style={{ 
        "--primary": corPrimaria,
        "--bg-suave": `color-mix(in srgb, ${corPrimaria} 8%, #f8fafc)`
      } as React.CSSProperties} 
      className="h-full w-full"
    >
      <AppLayout session={session} logoUrl={logoUrl}>{children}</AppLayout>
    </div>
  );
}
