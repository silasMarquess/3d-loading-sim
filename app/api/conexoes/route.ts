import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { encrypt } from "@/lib/sync/crypto";

// GET /api/conexoes — lista conexões da empresa
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const lista = await db
    .select()
    .from(empresaConexoes)
    .where(eq(empresaConexoes.empresaId, session.empresaId))
    .orderBy(empresaConexoes.createdAt);

  // Oculta a senha da resposta
  const listaSegura = lista.map(({ config, ...rest }) => ({
    ...rest,
    config: config
      ? { ...(config as Record<string, unknown>), senhaEncriptada: "***" }
      : null,
  }));

  return NextResponse.json(listaSegura);
}

// POST /api/conexoes — cria nova conexão
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await req.json();
  const { nome, tipoBanco, host, porta, database, usuario, senha, opcoes, mapeamentoColunas, filtroStatus, syncIntervalMinutos } = body;

  if (!nome || !tipoBanco || !host || !porta || !database || !usuario || !senha) {
    return NextResponse.json({ error: "Campos obrigatórios ausentes" }, { status: 400 });
  }

  // Criptografa a senha antes de salvar
  const senhaEncriptada = encrypt(senha);

  const config = { tipoBanco, host, porta: Number(porta), database, usuario, senhaEncriptada, opcoes };

  const [conexao] = await db
    .insert(empresaConexoes)
    .values({
      empresaId: session.empresaId,
      tipo: "database",
      tipoBanco,
      nome,
      ativo: true,
      config,
      mapeamentoColunas: mapeamentoColunas ?? null,
      filtroStatus: filtroStatus ?? null,
      syncIntervalMinutos: syncIntervalMinutos ?? 15,
    })
    .returning();

  return NextResponse.json({ id: conexao.id, nome: conexao.nome }, { status: 201 });
}
