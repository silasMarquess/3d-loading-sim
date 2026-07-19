"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Home, Package, Users, Truck, Route, Box,
  FileSpreadsheet, Plug, Settings, ChevronRight,
  ClipboardList, Building,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionPayload } from "@/lib/auth/session";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

interface AppSidebarProps {
  pathname: string;
  logoUrl?: string;
  session?: SessionPayload;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Principal",
    items: [
      { label: "Início",            href: "/",                   icon: Home  },
      { label: "Carregamentos",     href: "/carregamentos",      icon: ClipboardList },
      { label: "Mesa de Operações", href: "/carregamentos/novo", icon: Route },
    ],
  },
  {
    label: "Cadastros",
    items: [
      { label: "Veículos",  href: "/cadastros/veiculos", icon: Truck   },
      { label: "Produtos",  href: "/cadastros/produtos", icon: Package },
      { label: "Clientes",  href: "/cadastros/clientes", icon: Users   },
    ],
  },
  {
    label: "Configurações",
    items: [
      { label: "Importação de Dados", href: "/importacao", icon: FileSpreadsheet },
      { label: "Conexões ERP",        href: "/conexoes",   icon: Plug             },
      { label: "Perfil Empresa",      href: "/perfil",     icon: Building         },
    ],
  },
];

export function AppSidebar({ pathname, logoUrl, session }: AppSidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = session?.nomeFantasia
    ? session.nomeFantasia.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()
    : "S";

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        height: "100vh",
        zIndex: 9999,
        width: isHovered ? "220px" : "56px",
        transition: "width 300ms cubic-bezier(0.4, 0, 0.2, 1)",
      }}
      className="flex flex-col text-primary-foreground bg-primary border-r border-primary-foreground/10 shadow-[5px_0_25px_rgba(0,0,0,0.15)] overflow-hidden"
    >
      {/* Header / Logo */}
      <div className="h-16 border-b border-primary-foreground/10 flex items-center px-4 gap-4 shrink-0 overflow-hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white shadow-sm shrink-0 overflow-hidden p-0.5">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
          ) : (
            <Box className="size-5" />
          )}
        </div>
        <div className={cn(
          "flex flex-col transition-all duration-300 whitespace-nowrap",
          isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
        )}>
          <span className="font-bold text-sm tracking-tight text-white">3D-Loading</span>
          <span className="text-[10px] text-primary-foreground/70">Gestão de Cubagem</span>
        </div>
      </div>

      {/* Nav Groups */}
      <nav className="flex-1 py-4 flex flex-col overflow-y-auto overflow-x-hidden">
        {navGroups.map((group, gi) => (
          <div key={group.label} className={cn("flex flex-col", gi > 0 && "mt-1")}>

            {/* Group label — só aparece quando expandido */}
            <div className={cn(
              "px-4 pt-4 pb-1 transition-all duration-300 whitespace-nowrap overflow-hidden",
              isHovered ? "opacity-100 max-h-10" : "opacity-0 max-h-0"
            )}>
              <span className="text-[9px] font-bold uppercase tracking-widest text-primary-foreground/60">
                {group.label}
              </span>
            </div>

            {/* Divider quando colapsado (exceto o primeiro) */}
            {gi > 0 && !isHovered && (
              <div className="mx-4 my-2 h-px bg-primary-foreground/10" />
            )}

            {/* Items */}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={!isHovered ? item.label : undefined}
                  className={cn(
                    "w-full flex items-center px-4 py-2.5 text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 transition-all duration-150 relative overflow-hidden gap-4",
                    active && "text-primary-foreground bg-primary-foreground/15 border-l-4 border-primary-foreground pl-3"
                  )}
                >
                  <Icon className="size-5 shrink-0" />
                  <span className={cn(
                    "font-semibold text-sm transition-all duration-300 whitespace-nowrap",
                    isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
                  )}>
                    {item.label}
                  </span>
                  {/* Seta de ativo quando expandido */}
                  {active && isHovered && (
                    <ChevronRight className="size-3.5 ml-auto text-white/70 shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-primary-foreground/10 flex items-center gap-3 shrink-0 overflow-hidden relative">
        <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-xs shrink-0 text-white" title={session?.nomeFantasia || "Administrador"}>
          {initials}
        </div>
        <div className={cn(
          "flex flex-col transition-all duration-300 whitespace-nowrap flex-1 overflow-hidden",
          isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
        )}>
          <span className="font-bold text-xs text-white truncate pr-6">{session?.nomeFantasia || "Administrador"}</span>
          <span className="text-[9px] text-primary-foreground/70 truncate">{session?.email || "admin@logistica.com"}</span>
        </div>
        
        {/* Botão de Sair fixo à direita quando expandido */}
        {isHovered && (
          <button 
            onClick={handleLogout}
            className="absolute right-4 text-white/60 hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
            title="Sair"
          >
            <LogOut className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
