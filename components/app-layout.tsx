"use client";

import { usePathname, useRouter } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { LogOut, Settings, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth/session";

interface AppLayoutProps {
  children: React.ReactNode;
  session: SessionPayload;
}

export function AppLayout({ children, session }: AppLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const PAGE_TITLES: Record<string, { title: string; subtitle?: string }> = {
    "/": { title: "Dashboard" },
    "/carregamentos": { title: "Carregamentos", subtitle: "Gerenciamento de rotas" },
    "/carregamentos/novo": { title: "Novo Carregamento", subtitle: "Mesa de Operações • Mapeamento de Rotas e Cubagem 3D" },
    "/pedidos": { title: "Pedidos", subtitle: "Pedidos importados do ERP" },
    "/pedidos/novo": { title: "Novo Pedido" },
    "/cadastros/clientes": { title: "Clientes", subtitle: "Cadastro de clientes" },
    "/cadastros/produtos": { title: "Produtos", subtitle: "Cadastro de produtos" },
    "/cadastros/veiculos": { title: "Veículos", subtitle: "Frota de veículos" },
    "/conexoes": { title: "Conexões ERP", subtitle: "Integrações e sincronização" },
    "/conexoes/nova": { title: "Nova Conexão", subtitle: "Configurar integração com ERP" },
    "/importacao": { title: "Importação", subtitle: "Sincronização de dados" },
    "/perfil": { title: "Perfil", subtitle: "Dados da empresa" },
  };

  // Match exact or prefix (for dynamic routes like /carregamentos/[id])
  const pageInfo = PAGE_TITLES[pathname]
    ?? (pathname.match(/^\/carregamentos\/[^/]+\/editar$/) ? { title: "Editar Carregamento", subtitle: "Mesa de Operações • Mapeamento de Rotas e Cubagem 3D" } : null)
    ?? (pathname.match(/^\/carregamentos\/[^/]+$/) ? { title: "Detalhes do Carregamento", subtitle: "Rota e cubagem" } : null)
    ?? (pathname.match(/^\/cadastros\/clientes\/[^/]+$/) ? { title: "Editar Cliente" } : null)
    ?? (pathname.match(/^\/cadastros\/veiculos\/[^/]+$/) ? { title: "Editar Veículo" } : null)
    ?? { title: "Atala Colões" };

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = session.nomeFantasia
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className="h-screen overflow-hidden flex text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-950 font-sans">
      <AppSidebar pathname={pathname} />

      <div
        style={{ paddingLeft: "64px" }}
        className="flex-1 flex flex-col min-h-0 transition-all duration-300"
      >
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-200 px-6 bg-white dark:bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
          <div className="flex items-center gap-3 min-w-0">
            {pageInfo && (
              <>
                <div className="w-px h-5 bg-zinc-200 hidden sm:block" />
                <div className="min-w-0">
                  <h1 className="text-sm font-bold text-zinc-900 leading-tight truncate">{pageInfo.title}</h1>
                  {pageInfo.subtitle && (
                    <p className="text-[11px] text-zinc-400 font-medium leading-tight truncate hidden md:block">{pageInfo.subtitle}</p>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300 hidden sm:block">
              {session.nomeFantasia}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger render={<button className="outline-none cursor-pointer" />}>
                <Avatar>
                  <AvatarFallback className="bg-orange-600 text-white font-bold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-2 py-2">
                  <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100 truncate">
                    {session.nomeFantasia}
                  </p>
                  <p className="text-xs text-zinc-500 truncate">{session.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <User className="size-4 mr-2" /> Perfil
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings className="size-4 mr-2" /> Configurações
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                  <LogOut className="size-4 mr-2" /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main
          className={cn(
            "flex-1 min-h-0",
            pathname === "/visualizacao-3d" || pathname === "/carregamentos/novo"
              ? "p-0 overflow-hidden"
              : "p-8 pb-16 overflow-y-auto bg-zinc-100 dark:bg-zinc-950"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
