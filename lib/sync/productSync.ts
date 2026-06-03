import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { decryptCredentials } from "@/lib/sync/crypto";
import { upsertProductsBatch } from "@/lib/actions/products";
import { MapeamentoConexao } from "./queryBuilder";
import { SyncResult } from "./clientSync"; // re-using interface

export async function syncProdutos(conexaoId: string): Promise<SyncResult> {
  const result: SyncResult = { inserted: 0, updated: 0, errors: [] };

  const [conexao] = await db
    .select()
    .from(empresaConexoes)
    .where(and(eq(empresaConexoes.id, conexaoId), eq(empresaConexoes.ativo, true)))
    .limit(1);

  if (!conexao) throw new Error(`Conexão ${conexaoId} não encontrada ou inativa`);
  if (!conexao.config || !conexao.mapeamentoColunas) {
    throw new Error(`Conexão ${conexaoId} sem configuração ou mapeamento`);
  }

  const rawConfig = conexao.config as Record<string, unknown>;
  const mapeamento = conexao.mapeamentoColunas as MapeamentoConexao;

  if (!mapeamento.queryLivre) {
    throw new Error(`Conexão ${conexaoId} não possui query de produtos configurada.`);
  }

  const credenciais = decryptCredentials(rawConfig.senhaEncriptada as string);
  const connConfig: ConexaoConfig = {
    tipoBanco: conexao.tipoBanco as ConexaoConfig["tipoBanco"],
    host: rawConfig.host as string,
    porta: rawConfig.porta as number,
    database: rawConfig.database as string,
    usuario: rawConfig.usuario as string,
    senha: credenciais,
    opcoes: rawConfig.opcoes as Record<string, unknown> | undefined,
  };

  const connector = await createConnector(connConfig);

  try {
    const iso = conexao.ultimaSincronizacao ? conexao.ultimaSincronizacao.toISOString() : "1900-01-01T00:00:00.000Z";
    const query = mapeamento.queryLivre
      .replace(/\{\{DATA_CORTE\}\}/g, iso)
      .replace(/\{\{DATA_CORTE_SIMPLES\}\}/g, iso.replace("T", " ").replace("Z", ""))
      .trim();

    let rows: Record<string, unknown>[];
    try {
      rows = await connector.executeQuery(query);
    } catch (err) {
      result.errors.push({
        row: 0,
        message: `Erro ao executar query no ERP: ${err instanceof Error ? err.message : String(err)}`,
      });
      return result;
    }

    if (rows.length === 0) {
      return result; // Nada novo
    }

    const rowErrors: { row: number; message: string }[] = [];
    const rowsValidas: { descricao: string; sku?: string; comprimentoUtil: number; larguraUtil: number; alturaUtil: number; pesoKg: number }[] = [];

    rows.forEach((r, i) => {
      const comp  = parseFloat(String(r.comprimentoUtil ?? "0").replace(",", "."));
      const larg  = parseFloat(String(r.larguraUtil    ?? "0").replace(",", "."));
      const alt   = parseFloat(String(r.alturaUtil     ?? "0").replace(",", "."));
      const peso  = parseFloat(String(r.pesoKg         ?? "0").replace(",", "."));

      if (comp <= 0 || larg <= 0 || alt <= 0 || peso <= 0 || !r.descricao) {
        rowErrors.push({
          row: i + 1,
          message: `Linha ${i + 1}: dimensões ou peso inválidos (comp=${comp}, larg=${larg}, alt=${alt}, peso=${peso})`,
        });
      } else {
        rowsValidas.push({
          descricao: String(r.descricao),
          sku: r.sku ? String(r.sku) : undefined,
          comprimentoUtil: comp,
          larguraUtil: larg,
          alturaUtil: alt,
          pesoKg: peso,
        });
      }
    });

    if (rowsValidas.length > 0) {
      const batchResult = await upsertProductsBatch(rowsValidas);
      result.inserted = batchResult.inserted;
      result.updated = batchResult.updated;
      result.errors = [...rowErrors, ...batchResult.errors];
    } else {
      result.errors = rowErrors;
    }

    // Atualiza timestamp da última sincronização
    await db
      .update(empresaConexoes)
      .set({ ultimaSincronizacao: new Date() })
      .where(eq(empresaConexoes.id, conexaoId));

  } finally {
    await connector.close();
  }

  return result;
}
