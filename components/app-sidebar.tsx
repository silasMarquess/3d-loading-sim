"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Home, Package, Users, Truck, Route, Box, FileSpreadsheet, Plug } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  pathname: string;
}

export function AppSidebar({ pathname }: AppSidebarProps) {
  const [isHovered, setIsHovered] = useState(false);

  const menuItems = [
    { label: "Início",      href: "/",                   icon: Home },
    { label: "Veículos",    href: "/cadastros/veiculos",  icon: Truck },
    { label: "Produtos",    href: "/cadastros/produtos",  icon: Package },
    { label: "Clientes",    href: "/cadastros/clientes",  icon: Users },
    { label: "Importação",  href: "/importacao",          icon: FileSpreadsheet },
    { label: "Conexões ERP", href: "/conexoes",           icon: Plug },
    { label: "Carregamento", href: "/carregamentos/novo", icon: Route },
  ];

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: "linear-gradient(to bottom, #ea580c, #c2410c)",
        position: "fixed",
        top: 0,
        left: 0,
        height: "100vh",
        zIndex: 9999,
        width: isHovered ? "256px" : "64px",
        transition: "width 300ms cubic-bezier(0.4, 0, 0.2, 1)",
      }}
      className="flex flex-col text-white border-r border-orange-500/20 shadow-[5px_0_25px_rgba(0,0,0,0.15)] overflow-hidden"
    >
      {/* Header / Logo */}
      <div className="h-16 border-b border-orange-500/40 flex items-center px-4 gap-4 shrink-0 overflow-hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white shadow-sm shrink-0">
          <Box className="size-5.5" />
        </div>
        <div
          className={cn(
            "flex flex-col transition-all duration-300 whitespace-nowrap",
            isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
          )}
        >
          <span className="font-bold text-sm tracking-tight text-white">3D-Loading</span>
          <span className="text-[10px] text-orange-100/70">Gestão de Cubagem</span>
        </div>
      </div>

      {/* Menu Items */}
      <nav className="flex-1 py-6 flex flex-col gap-3.5 overflow-y-auto overflow-x-hidden">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "w-full flex items-center px-4 py-3 text-orange-100 hover:text-white hover:bg-white/10 active:scale-98 transition-all duration-150 relative overflow-hidden gap-4",
                isActive && "text-white bg-white/15 border-l-4 border-white pl-3"
              )}
            >
              <Icon className="size-6 shrink-0" />
              <span
                className={cn(
                  "font-semibold text-sm transition-all duration-300 whitespace-nowrap",
                  isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-orange-500/40 flex items-center px-4 gap-4 shrink-0 overflow-hidden">
        <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-xs shrink-0 text-white">
          S
        </div>
        <div
          className={cn(
            "flex flex-col transition-all duration-300 whitespace-nowrap",
            isHovered ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4 w-0 h-0 overflow-hidden"
          )}
        >
          <span className="font-bold text-xs text-white">Silas</span>
          <span className="text-[9px] text-orange-100/70">Administrador</span>
        </div>
      </div>
    </div>
  );
}
