import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { decrypt } from "@/lib/sync/crypto";

/**
 * POST /api/conexoes/schema
 * Dado as credenciais, retorna tabelas e opcionalmente colunas de uma tabela.
 * Body: { tipoBanco, host, porta, database, usuario, senha, tabela? }
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await req.json();
  const { tipoBanco, host, porta, database, usuario, senha, opcoes, tabela } = body;

  const config: ConexaoConfig = {
    tipoBanco,
    host,
    porta: Number(porta),
    database,
    usuario,
    senha: senha.startsWith("AES:") ? decrypt(senha) : senha,
    opcoes,
  };

  const connector = await createConnector(config);

  try {
    if (tabela) {
      // Retorna colunas de uma tabela específica
      const colunas = await connector.listColumns(tabela);
      await connector.close();
      return NextResponse.json({ tabela, colunas });
    } else {
      // Retorna lista de tabelas
      const tabelas = await connector.listTables();
      await connector.close();
      return NextResponse.json({ tabelas });
    }
  } catch (err) {
    await connector.close().catch(() => {});
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 400 }
    );
  }
}
