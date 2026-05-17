"use client"

import { usePathname } from "next/navigation"

export function HeaderTitle() {
  const pathname = usePathname()

  let title = "3D-Loading"
  
  if (pathname === "/") {
    title = "Início"
  } else if (pathname.startsWith("/cadastros/veiculos")) {
    title = "Cadastro de Veículos"
  } else if (pathname.startsWith("/cadastros/produtos")) {
    title = "Cadastro de Produtos"
  } else if (pathname.startsWith("/pedidos")) {
    title = "Operações de Pedidos"
  }

  return <h1 className="text-lg font-semibold">{title}</h1>
}
