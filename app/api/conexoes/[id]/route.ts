import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { encrypt } from "@/lib/sync/crypto";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.empresaId) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const [conexao] = await db
      .select()
      .from(empresaConexoes)
      .where(
        and(
          eq(empresaConexoes.id, id),
          eq(empresaConexoes.empresaId, session.empresaId)
        )
      )
      .limit(1);

    if (!conexao) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

    return NextResponse.json(conexao);
  } catch (error: any) {
    return NextResponse.json({ error: "Erro interno", details: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.empresaId) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { nome, tipoBanco, host, porta, database, usuario, senha, opcoes, mapeamentoColunas, filtroStatus, syncIntervalMinutos } = body;

    // Se a senha não começar com AES:, significa que foi alterada e precisa ser criptografada.
    const senhaEncriptada = senha.startsWith("AES:") ? senha : encrypt(senha);

    const config = { tipoBanco, host, porta: Number(porta), database, usuario, senhaEncriptada, opcoes };

    await db
      .update(empresaConexoes)
      .set({
        tipoBanco,
        nome,
        config,
        mapeamentoColunas: mapeamentoColunas ?? null,
        filtroStatus: filtroStatus ?? null,
        syncIntervalMinutos: syncIntervalMinutos ?? 15,
      })
      .where(
        and(
          eq(empresaConexoes.id, id),
          eq(empresaConexoes.empresaId, session.empresaId)
        )
      );

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: "Erro interno", details: error.message }, { status: 500 });
  }
}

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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.empresaId) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { ativo } = body;

    await db
      .update(empresaConexoes)
      .set({ ativo })
      .where(
        and(
          eq(empresaConexoes.id, id),
          eq(empresaConexoes.empresaId, session.empresaId)
        )
      );

    return NextResponse.json({ ok: true, ativo });
  } catch (error: any) {
    return NextResponse.json({ error: "Erro interno", details: error.message }, { status: 500 });
  }
}
