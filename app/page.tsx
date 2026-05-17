import { Truck, Package, FileText, BarChart3, Box, ClipboardList } from "lucide-react"

export default function Home() {
  return (
    <div className="flex flex-col gap-8">
      {/* Header / Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-orange-500 to-orange-600 p-8 text-white shadow-xl">
        <div className="relative z-10 space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Bem-vindo ao 3D-Loading</h1>
          <p className="text-orange-100 max-w-xl">
            Otimize o carregamento de estofados e colchões, maximize a ocupação volumétrica e garanta a integridade física dos produtos.
          </p>
        </div>
        {/* Decorative background shape */}
        <div className="absolute right-0 top-0 h-full w-1/3 bg-white/10 [clip-path:polygon(100%_0,0_0,100%_100%)]" />
      </div>

      {/* Grid de Cards de Ação */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Card Cadastros */}
        <div className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 transition-colors group-hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400">
              <ClipboardList className="size-6" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Cadastros Base</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Gerencie veículos e produtos.</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <a href="/cadastros/veiculos" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">Veículos</a>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <a href="/cadastros/produtos" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">Produtos</a>
          </div>
        </div>

        {/* Card Operações */}
        <div className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 transition-colors group-hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400">
              <FileText className="size-6" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Operações</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Abra pedidos e monte cargas.</p>
            </div>
          </div>
          <div className="mt-4">
            <a href="/pedidos/novo" className="text-sm font-medium text-orange-600 hover:underline dark:text-orange-400">Abrir Novo Pedido →</a>
          </div>
        </div>

        {/* Card Simulação */}
        <div className="group relative overflow-hidden rounded-xl border bg-white p-6 transition-all hover:shadow-lg dark:bg-zinc-900">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-50 text-orange-600 transition-colors group-hover:bg-orange-100 dark:bg-orange-900/20 dark:text-orange-400">
              <Box className="size-6" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">Simulador 3D</h3>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">Visualize a ocupação do baú.</p>
            </div>
          </div>
          <div className="mt-4">
            <span className="text-sm text-zinc-400 dark:text-zinc-600">Em desenvolvimento...</span>
          </div>
        </div>
      </div>

      {/* Seção de Métricas (Dashboard inicial) */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight">Métricas de Ocupação (Simulação)</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Card Métrica 1 */}
          <div className="rounded-lg border bg-white p-4 dark:bg-zinc-900">
            <div className="text-sm text-zinc-500 dark:text-zinc-400">Ocupação Média</div>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">87.5%</div>
          </div>
          {/* Card Métrica 2 */}
          <div className="rounded-lg border bg-white p-4 dark:bg-zinc-900">
            <div className="text-sm text-zinc-500 dark:text-zinc-400">Veículos Ativos</div>
            <div className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">12</div>
          </div>
          {/* Card Métrica 3 */}
          <div className="rounded-lg border bg-white p-4 dark:bg-zinc-900">
            <div className="text-sm text-zinc-500 dark:text-zinc-400">Pedidos Pendentes</div>
            <div className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">34</div>
          </div>
          {/* Card Métrica 4 */}
          <div className="rounded-lg border bg-white p-4 dark:bg-zinc-900">
            <div className="text-sm text-zinc-500 dark:text-zinc-400">Avarias Evitadas</div>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">+15%</div>
          </div>
        </div>
      </div>
    </div>
  )
}
