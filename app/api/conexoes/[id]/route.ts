import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.empresaId) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    await db
      .delete(empresaConexoes)
      .where(
        and(
          eq(empresaConexoes.id, id),
          eq(empresaConexoes.empresaId, session.empresaId)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error("Erro ao remover conexao:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor", details: error.message },
      { status: 500 }
    );
  }
}
