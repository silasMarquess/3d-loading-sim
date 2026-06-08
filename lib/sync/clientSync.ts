import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { empresaConexoes } from "@/lib/db/schema";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { decryptCredentials } from "@/lib/sync/crypto";
import { upsertClientsBatch } from "@/lib/actions/clients";
import { MapeamentoConexao } from "./queryBuilder";

export interface SyncResult {
  inserted: number;
  updated: number;
  errors: { row: number; message: string }[];
}

export async function syncClientes(conexaoId: string): Promise<SyncResult> {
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
    throw new Error(`Conexão ${conexaoId} não possui query de clientes configurada.`);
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

    const mappedRows = rows.map((r, i) => {
      return {
        nome: r.nome ? String(r.nome) : `Cliente Sem Nome ${i}`,
        codigoErp: r.codigoErp ? String(r.codigoErp) : undefined,
        endereco: r.endereco ? String(r.endereco) : undefined,
        lat: r.lat ? parseFloat(String(r.lat)) : undefined,
        lng: r.lng ? parseFloat(String(r.lng)) : undefined,
      };
    });

    if (mappedRows.length > 0) {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < mappedRows.length; i += CHUNK_SIZE) {
        const chunk = mappedRows.slice(i, i + CHUNK_SIZE);
        const batchResult = await upsertClientsBatch(chunk);
        result.inserted += batchResult.inserted;
        result.updated += batchResult.updated;
        result.errors.push(...batchResult.errors);
        
        if (i + CHUNK_SIZE < mappedRows.length) {
          await new Promise(res => setTimeout(res, 50));
        }
      }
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
