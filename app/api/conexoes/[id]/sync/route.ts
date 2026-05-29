import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { syncPedidos } from "@/lib/sync/orderSync";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

/**
 * POST /api/conexoes/[id]/sync
 * Dispara uma sincronização manual para a conexão especificada.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // Verifica que a conexão pertence à empresa do usuário
  const [conexao] = await db
    .select({ id: empresaConexoes.id, nome: empresaConexoes.nome })
    .from(empresaConexoes)
    .where(
      and(
        eq(empresaConexoes.id, id),
        eq(empresaConexoes.empresaId, session.empresaId)
      )
    )
    .limit(1);

  if (!conexao) {
    return NextResponse.json({ error: "Conexão não encontrada" }, { status: 404 });
  }

  try {
    const result = await syncPedidos(id);
    return NextResponse.json({
      ok: true,
      pedidosNovos: result.pedidosNovos,
      pedidosIgnorados: result.pedidosIgnorados,
      erros: result.erros.length,
      detalhesErros: result.erros,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
