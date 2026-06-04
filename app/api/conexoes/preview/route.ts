import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { decrypt } from "@/lib/sync/crypto";

/**
 * POST /api/conexoes/preview
 * Executa a query livre e retorna as primeiras 10 linhas + nomes das colunas.
 * Body: { tipoBanco, host, porta, database, usuario, senha, query }
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const body = await req.json();
  const { tipoBanco, host, porta, database, usuario, senha, opcoes, query } = body;

  if (!query?.trim()) {
    return NextResponse.json({ error: "Query não informada" }, { status: 400 });
  }

  const config: ConexaoConfig = {
    tipoBanco,
    host,
    porta: Number(porta),
    database,
    usuario,
    senha: senha?.startsWith("AES:") ? decrypt(senha) : senha,
    opcoes,
  };

  const connector = await createConnector(config);

  try {
    // Envolve a query do usuário em um SELECT TOP/LIMIT para pegar apenas as primeiras 10 linhas
    let previewQuery = query.trim().replace(/;$/, "");

    if (tipoBanco === "sqlserver") {
      // Para SQL Server: injeta TOP 10 no primeiro SELECT se ainda não tiver
      if (!/SELECT\s+TOP\s+\d+/i.test(previewQuery)) {
        previewQuery = previewQuery.replace(/^\s*SELECT\s+/i, "SELECT TOP 10 ");
      }
    } else if (tipoBanco === "mysql" || tipoBanco === "postgresql") {
      previewQuery = `SELECT * FROM (${previewQuery}) AS __preview__ LIMIT 10`;
    } else {
      // Fallback genérico
      previewQuery = `${previewQuery} FETCH FIRST 10 ROWS ONLY`;
    }

    const rows = await connector.executeQuery(previewQuery);
    await connector.close();

    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

    return NextResponse.json({ columns, rows, total: rows.length });
  } catch (err) {
    await connector.close().catch(() => {});
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 400 }
    );
  }
}
