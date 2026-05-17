"use client";

import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { User, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="h-screen overflow-hidden flex text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 font-sans">
      {/* Custom Hover-Expanding Sidebar (always visible on the left) */}
      <AppSidebar pathname={pathname} />

      {/* Main Content Pane */}
      <div
        style={{ paddingLeft: "64px" }}
        className="flex-1 flex flex-col min-h-0 transition-all duration-300"
      >
        <header className="flex h-16 shrink-0 items-center justify-between border-b px-6 bg-white dark:bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
          <div></div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">Silas</span>
            <DropdownMenu>
              <DropdownMenuTrigger render={<button className="outline-none cursor-pointer" />}>
                <Avatar>
                  <AvatarImage src="" />
                  <AvatarFallback className="bg-orange-600 text-white font-bold">S</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Minha Conta
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <User className="size-4 mr-2" />
                  Visualizar Perfil
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings className="size-4 mr-2" />
                  Configurações
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  <LogOut className="size-4 mr-2" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className={cn(
          "flex-1 min-h-0",
          pathname === "/visualizacao-3d"
            ? "p-0 overflow-hidden"
            : "p-6 pb-10 overflow-y-auto bg-zinc-100/60 dark:bg-zinc-950"
        )}>
          {children}
        </main>
      </div>
    </div>
  );
}
