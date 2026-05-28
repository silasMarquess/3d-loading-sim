import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { decrypt } from "@/lib/sync/crypto";

/**
 * POST /api/conexoes/test
 * Testa uma conexão ERP sem salvar nada.
 * Body: { tipoBanco, host, porta, database, usuario, senha }
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await req.json();
  const { tipoBanco, host, porta, database, usuario, senha, opcoes } = body;

  if (!tipoBanco || !host || !porta || !database || !usuario || !senha) {
    return NextResponse.json({ error: "Campos de conexão incompletos" }, { status: 400 });
  }

  const config: ConexaoConfig = {
    tipoBanco,
    host,
    porta: Number(porta),
    database,
    usuario,
    // Senha pode vir em plaintext (novo cadastro) ou criptografada (re-test)
    senha: senha.startsWith("AES:") ? decrypt(senha) : senha,
    opcoes,
  };

  const connector = await createConnector(config);

  try {
    await connector.testConnection();
    const tables = await connector.listTables();
    await connector.close();

    return NextResponse.json({
      ok: true,
      message: `Conexão estabelecida! ${tables.length} tabelas encontradas.`,
      totalTabelas: tables.length,
    });
  } catch (err) {
    await connector.close().catch(() => {});
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: `Falha na conexão: ${message}` },
      { status: 400 }
    );
  }
}
