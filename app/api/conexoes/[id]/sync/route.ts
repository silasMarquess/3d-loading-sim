import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { syncPedidos } from "@/lib/sync/orderSync";
import { syncClientes } from "@/lib/sync/clientSync";
import { syncProdutos } from "@/lib/sync/productSync";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";
import { MapeamentoConexao } from "@/lib/sync/queryBuilder";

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
    .select({ id: empresaConexoes.id, nome: empresaConexoes.nome, mapeamentoColunas: empresaConexoes.mapeamentoColunas })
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
    const mapeamento = (conexao.mapeamentoColunas || {}) as MapeamentoConexao;
    const entidade = mapeamento.entidade || "pedidos";

    if (entidade === "clientes") {
      const result = await syncClientes(id);
      return NextResponse.json({
        ok: true,
        entidade: "clientes",
        inserted: result.inserted,
        updated: result.updated,
        erros: result.errors.length,
        detalhesErros: result.errors,
      });
    } else if (entidade === "produtos") {
      const result = await syncProdutos(id);
      return NextResponse.json({
        ok: true,
        entidade: "produtos",
        inserted: result.inserted,
        updated: result.updated,
        erros: result.errors.length,
        detalhesErros: result.errors,
      });
    } else {
      const result = await syncPedidos(id);
      return NextResponse.json({
        ok: true,
        entidade: "pedidos",
        pedidosNovos: result.pedidosNovos,
        pedidosAtualizados: result.pedidosAtualizados,
        pedidosIgnorados: result.pedidosIgnorados,
        erros: result.erros.length,
        detalhesErros: result.erros,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
