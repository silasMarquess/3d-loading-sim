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
          <div />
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
