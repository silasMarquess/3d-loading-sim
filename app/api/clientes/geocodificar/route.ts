import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { clientes, empresas } from "@/lib/db/schema";
import { eq, and, isNull, isNotNull, sql } from "drizzle-orm";

const GOOGLE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
const BATCH_SIZE = 50; // geocodifica até 50 por chamada (limite de rate)
const DELAY_MS = 100; // 100ms entre requests para respeitar QPS

async function geocodeAddress(nomeCliente: string, address: string, regionHint: string): Promise<{ lat: number; lng: number } | null> {
  const query = encodeURIComponent(`${nomeCliente.trim()}, ${address.trim()}, ${regionHint}`);
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${query}&key=${GOOGLE_API_KEY}&language=pt-BR`;
  
  const res = await fetch(url);
  if (!res.ok) return null;
  
  const data = await res.json();
  if (data.status !== "OK" || !data.results?.[0]) return null;
  
  const { lat, lng } = data.results[0].geometry.location;
  return { lat, lng };
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * GET /api/clientes/geocodificar — retorna quantos clientes precisam de geocodificação
 */
export async function GET() {
  const session = await getSession();
  if (!session?.empresaId) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const [semCoordenadas] = await db
    .select({ count: sql<number>`count(*)` })
    .from(clientes)
    .where(and(
      eq(clientes.empresaId, session.empresaId),
      isNull(clientes.lat)
    ));

  const [comCoordenadas] = await db
    .select({ count: sql<number>`count(*)` })
    .from(clientes)
    .where(and(
      eq(clientes.empresaId, session.empresaId),
      isNotNull(clientes.lat),
    ));

  return NextResponse.json({
    semCoordenadas: Number(semCoordenadas?.count ?? 0),
    comCoordenadas: Number(comCoordenadas?.count ?? 0),
  });
}

/**
 * POST /api/clientes/geocodificar — geocodifica em lote os clientes sem lat/lng
 */
export async function POST() {
  const session = await getSession();
  if (!session?.empresaId) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  // Busca o estado da empresa para usar como contexto regional (evita que ruas genéricas caiam em SP/RJ)
  const [empresa] = await db
    .select({ estado: empresas.estado })
    .from(empresas)
    .where(eq(empresas.id, session.empresaId))
    .limit(1);

  const regionHint = empresa?.estado ? `${empresa.estado}, Brasil` : "Brasil";

  // Busca clientes sem coordenadas
  const clientesSemCoord = await db
    .select({
      id: clientes.id,
      nome: clientes.nome,
      endereco: clientes.endereco,
      bairro: clientes.bairro,
      cidade: clientes.cidade,
      estado: clientes.estado,
      cep: clientes.cep
    })
    .from(clientes)
    .where(and(
      eq(clientes.empresaId, session.empresaId),
      isNull(clientes.lat)
    ))
    .limit(BATCH_SIZE);

  let resolvidos = 0;
  let falhas = 0;
  const detalhes: { nome: string; status: string }[] = [];

  for (const cliente of clientesSemCoord) {
    const fullAddress = [
      cliente.endereco,
      cliente.bairro,
      cliente.cidade ? `${cliente.cidade}${cliente.estado ? ` - ${cliente.estado}` : ''}` : cliente.estado,
      cliente.cep
    ].filter(Boolean).join(", ");

    if (!fullAddress) { falhas++; continue; }

    let success = false;
    try {
      const coords = await geocodeAddress(cliente.nome, fullAddress, regionHint);
      if (coords) {
        await db
          .update(clientes)
          .set({ 
            lat: coords.lat.toString(), 
            lng: coords.lng.toString(),
            geocodificadoEm: new Date(),
          })
          .where(eq(clientes.id, cliente.id));
        resolvidos++;
        success = true;
        detalhes.push({ nome: cliente.nome, status: `✅ ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` });
      } else {
        falhas++;
        detalhes.push({ nome: cliente.nome, status: "❌ Não encontrado" });
      }
    } catch {
      falhas++;
      detalhes.push({ nome: cliente.nome, status: "❌ Erro na API" });
    }
    
    // Marca como geocodificado mesmo em caso de falha para não ficar em loop infinito
    if (!success) {
      await db
        .update(clientes)
        .set({ geocodificadoEm: new Date() })
        .where(eq(clientes.id, cliente.id));
    }

    await sleep(DELAY_MS);
  }

  // Quantos ainda restam para geocodificar
  const [restantes] = await db
    .select({ count: sql<number>`count(*)` })
    .from(clientes)
    .where(and(
      eq(clientes.empresaId, session.empresaId),
      isNull(clientes.lat)
    ));

  return NextResponse.json({
    ok: true,
    resolvidos,
    falhas,
    restantes: Number(restantes?.count ?? 0),
    lote: clientesSemCoord.length,
    detalhes,
  });
}
