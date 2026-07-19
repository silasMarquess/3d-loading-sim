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
  logoUrl?: string;
}

export function AppLayout({ children, session, logoUrl }: AppLayoutProps) {
  const pathname = usePathname();

  return (
    <div className="h-screen overflow-hidden flex text-zinc-900 dark:text-zinc-100 font-sans" style={{ backgroundColor: "var(--bg-suave, #f4f4f5)" }}>
      <AppSidebar pathname={pathname} logoUrl={logoUrl} session={session} />

      <div
        style={{ paddingLeft: "56px" }}
        className="flex-1 flex flex-col min-h-0 transition-all duration-300"
      >
        <main
          className={cn(
            "flex-1 min-h-0",
            pathname === "/visualizacao-3d" || pathname === "/carregamentos/novo"
              ? "p-0 overflow-hidden"
              : "p-8 pb-16 overflow-y-auto"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
