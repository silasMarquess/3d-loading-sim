"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus, ClipboardList, Package } from "lucide-react"

// Dados fictícios para a listagem
const dummyOrders = [
  {
    id: "1",
    codigoErp: "PED-12345",
    clienteNome: "Silas Silva",
    dataPedido: "2026-05-12T10:00:00Z",
    status: "pendente",
    itensCount: 3,
  },
  {
    id: "2",
    codigoErp: "PED-12346",
    clienteNome: "Maria Oliveira",
    dataPedido: "2026-05-11T14:30:00Z",
    status: "carregado",
    itensCount: 1,
  },
  {
    id: "3",
    codigoErp: "PED-12347",
    clienteNome: "Empresa XYZ",
    dataPedido: "2026-05-10T09:15:00Z",
    status: "faturado",
    itensCount: 5,
  },
]

export default function PedidosPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gestão de Pedidos</h2>
          <p className="text-zinc-500 dark:text-zinc-400">Visualize e gerencie os pedidos para carregamento.</p>
        </div>

        <Button render={<Link href="/pedidos/novo" />} className="bg-orange-600 hover:bg-orange-700 text-white">
          <Plus className="size-4 mr-2" /> Novo Pedido
        </Button>
      </div>

      {/* Listagem em Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {dummyOrders.map((order) => (
          <div key={order.id} className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                <ClipboardList className="size-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">{order.clienteNome}</h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  ERP: {order.codigoErp || "N/D"}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Data: {new Date(order.dataPedido).toLocaleDateString("pt-BR")}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    order.status === "pendente" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400" :
                    order.status === "carregado" ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400" :
                    "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}>
                    {order.status.toUpperCase()}
                  </span>
                  <span className="flex items-center text-xs text-zinc-500 dark:text-zinc-400">
                    <Package className="size-3 mr-1" /> {order.itensCount} itens
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
