"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Truck, Ruler, Weight } from "lucide-react"
import { Canvas } from "@react-three/fiber"
import { OrbitControls, Edges, Html } from "@react-three/drei"

// Dados fictícios (copiados para simulação)
const dummyVehicles = [
  {
    id: "1",
    descricao: "Caminhão Baú Truck",
    placa: "AAA-1234",
    renavam: "12345678901",
    comprimentoUtil: 850,
    larguraUtil: 245,
    alturaUtil: 260,
    capacidadeKg: 12000,
  },
  {
    id: "2",
    descricao: "Carreta 3 Eixos",
    placa: "BBB-5678",
    renavam: "23456789012",
    comprimentoUtil: 1350,
    larguraUtil: 250,
    alturaUtil: 270,
    capacidadeKg: 25000,
  },
  {
    id: "3",
    descricao: "VUC (Veículo Urbano)",
    placa: "CCC-9012",
    renavam: "34567890123",
    comprimentoUtil: 450,
    larguraUtil: 220,
    alturaUtil: 220,
    capacidadeKg: 3000,
  },
]

// Componente do Baú 3D (Simulação de Caminhão Real)
function BoxBau({ dims }: { dims: { w: number, h: number, d: number } }) {
  const w = dims.w / 100
  const h = dims.h / 100
  const d = dims.d / 100

  return (
    <group>
      {/* O Baú */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial 
          color="#ea580c" 
          transparent={true} 
          opacity={0.4}
          roughness={0.2}
          metalness={0.5}
        />
        <Edges color="#ffffff" threshold={15} />
      </mesh>

      {/* Cabine */}
      <mesh position={[w / 2 + 0.75, -h / 2 + 1.0, 0]}>
        <boxGeometry args={[1.5, 2.0, d]} />
        <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.8} />
        <Edges color="#ffffff" threshold={15} />
      </mesh>
      
      {/* Para-brisa (detalhe na cabine) */}
      <mesh position={[w / 2 + 1.45, -h / 2 + 1.4, 0]}>
        <boxGeometry args={[0.1, 0.8, d * 0.9]} />
        <meshStandardMaterial color="#38bdf8" opacity={0.8} transparent={true} />
      </mesh>

      {/* Rodas (Cilindros) */}
      {/* Traseira Esquerda */}
      <mesh position={[-w / 2 + 1.5, -h / 2 - 0.35, d / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.3, 32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      {/* Traseira Direita */}
      <mesh position={[-w / 2 + 1.5, -h / 2 - 0.35, -d / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.3, 32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      {/* Dianteira Esquerda */}
      <mesh position={[w / 2 + 0.5, -h / 2 - 0.35, d / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.3, 32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>
      {/* Dianteira Direita */}
      <mesh position={[w / 2 + 0.5, -h / 2 - 0.35, -d / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.3, 32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} />
      </mesh>

      {/* Rótulos de Dimensões */}
      {/* Comprimento */}
      <Html position={[0, -h / 2, d / 2 + 0.2]} center>
        <div className="bg-white/90 dark:bg-zinc-900/90 px-2 py-1 rounded-md shadow-md text-xs font-bold text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 whitespace-nowrap">
          Comp: {(dims.w / 100).toFixed(2)}m
        </div>
      </Html>
      
      {/* Largura */}
      <Html position={[-w / 2 - 0.2, -h / 2, 0]} center>
        <div className="bg-white/90 dark:bg-zinc-900/90 px-2 py-1 rounded-md shadow-md text-xs font-bold text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 whitespace-nowrap">
          Larg: {(dims.d / 100).toFixed(2)}m
        </div>
      </Html>

      {/* Altura */}
      <Html position={[-w / 2, 0, d / 2 + 0.2]} center>
        <div className="bg-white/90 dark:bg-zinc-900/90 px-2 py-1 rounded-md shadow-md text-xs font-bold text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 whitespace-nowrap">
          Alt: {(dims.h / 100).toFixed(2)}m
        </div>
      </Html>
    </group>
  )
}

export default function VehicleDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params)
  const router = useRouter()

  const vehicle = dummyVehicles.find((v) => v.id === id)

  if (!vehicle) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] gap-4">
        <h2 className="text-2xl font-bold">Veículo não encontrado</h2>
        <Button onClick={() => router.back()}>Voltar</Button>
      </div>
    )
  }

  const volume = ((vehicle.comprimentoUtil * vehicle.larguraUtil * vehicle.alturaUtil) / 1000000).toFixed(2)

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{vehicle.descricao}</h2>
            <p className="text-zinc-500 dark:text-zinc-400">Visualização 3D do Baú</p>
          </div>
        </div>
      </div>

      {/* Cards de Informação */}
      <div className="flex flex-row gap-4 overflow-x-auto">
        <div className="border rounded-xl p-4 bg-white dark:bg-zinc-900 shadow-sm flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 text-zinc-500 mb-1">
            <Truck className="size-4" />
            <span className="text-xs font-medium">Identificação</span>
          </div>
          <p className="text-sm font-semibold">Placa: {vehicle.placa}</p>
          <p className="text-xs text-zinc-500">Renavam: {vehicle.renavam}</p>
        </div>
        <div className="border rounded-xl p-4 bg-white dark:bg-zinc-900 shadow-sm flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 text-zinc-500 mb-1">
            <Ruler className="size-4" />
            <span className="text-xs font-medium">Dimensões (cm)</span>
          </div>
          <p className="text-sm font-semibold">{vehicle.comprimentoUtil} x {vehicle.larguraUtil} x {vehicle.alturaUtil}</p>
          <p className="text-xs text-zinc-500">Comp x Larg x Alt</p>
        </div>
        <div className="border rounded-xl p-4 bg-white dark:bg-zinc-900 shadow-sm flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 text-zinc-500 mb-1">
            <Weight className="size-4" />
            <span className="text-xs font-medium">Capacidade</span>
          </div>
          <p className="text-sm font-semibold">{vehicle.capacidadeKg} kg</p>
          <p className="text-xs text-zinc-500">Peso máximo</p>
        </div>
        <div className="border rounded-xl p-4 bg-white dark:bg-zinc-900 shadow-sm flex-1 min-w-[200px]">
          <div className="flex items-center gap-2 text-orange-600 mb-1">
            <span className="text-xs font-medium">Volume Total</span>
          </div>
          <p className="text-xl font-bold text-orange-600">{volume} m³</p>
        </div>
      </div>

      {/* Canvas 3D */}
      <div className="flex-1 min-h-[400px] border rounded-xl bg-zinc-50 dark:bg-zinc-950 overflow-hidden relative">
        <div className="absolute top-4 left-4 z-10">
          <p className="text-xs text-zinc-500 bg-white/80 dark:bg-zinc-900/80 px-2 py-1 rounded-md shadow-sm">
            Use o mouse para rotacionar e o scroll para dar zoom.
          </p>
        </div>
        <Canvas camera={{ position: [5, 5, 5], fov: 50 }}>
          <ambientLight intensity={0.7} />
          <pointLight position={[10, 10, 10]} intensity={1.5} />
          <directionalLight position={[-10, 10, -10]} intensity={0.5} />
          
          {/* Eixos para referência */}
          <axesHelper args={[5]} />
          
          {/* O Baú */}
          {/* Passamos as dimensões reais para o componente */}
          <BoxBau dims={{ w: vehicle.comprimentoUtil, h: vehicle.alturaUtil, d: vehicle.larguraUtil }} />
          
          <OrbitControls />
        </Canvas>
      </div>
    </div>
  )
}
