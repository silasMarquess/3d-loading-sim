import { eq, and, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { empresaConexoes, products } from "@/lib/db/schema";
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

    const extrairDimensoes = mapeamento.extrairDimensoesDescricao === true;
    const ordem = mapeamento.ordemDimensoes || "CxLxA";
    const regexDimensoes = /(\d+(?:[.,]\d+)?)\s*(?:x|X|\*)\s*(\d+(?:[.,]\d+)?)\s*(?:x|X|\*)\s*(\d+(?:[.,]\d+)?)/;

    rows.forEach((r, i) => {
      let comp  = parseFloat(String(r.comprimentoUtil ?? "0").replace(",", "."));
      let larg  = parseFloat(String(r.larguraUtil    ?? "0").replace(",", "."));
      let alt   = parseFloat(String(r.alturaUtil     ?? "0").replace(",", "."));
      const peso  = parseFloat(String(r.pesoKg         ?? "0").replace(",", "."));
      const descricaoOriginal = String(r.descricao || "");

      // Extração de dimensões via regex na descrição se configurado
      if (extrairDimensoes && descricaoOriginal) {
        const match = descricaoOriginal.match(regexDimensoes);
        if (match) {
          const v1 = parseFloat(match[1].replace(",", "."));
          const v2 = parseFloat(match[2].replace(",", "."));
          const v3 = parseFloat(match[3].replace(",", "."));
          
          if (!isNaN(v1) && !isNaN(v2) && !isNaN(v3)) {
            // Apenas sobrescreve se a query não retornou os dados validos ou se preferirmos usar o regex (aqui usa se a dimensão atual for <= 0 ou simplesmente assumir da string)
            if (ordem === "CxLxA") {
              if (comp <= 0) comp = v1;
              if (larg <= 0) larg = v2;
              if (alt <= 0) alt = v3;
            } else if (ordem === "LxCxA") {
              if (larg <= 0) larg = v1;
              if (comp <= 0) comp = v2;
              if (alt <= 0) alt = v3;
            } else if (ordem === "AxLxC") {
              if (alt <= 0) alt = v1;
              if (larg <= 0) larg = v2;
              if (comp <= 0) comp = v3;
            }
          }
        }
      }

      if (comp <= 0 || larg <= 0 || alt <= 0 || peso <= 0 || !r.descricao) {
        rowErrors.push({
          row: i + 1,
          message: `Linha ${i + 1}: dimensões ou peso inválidos (comp=${comp}, larg=${larg}, alt=${alt}, peso=${peso})`,
        });
      } else {
        rowsValidas.push({
          descricao: descricaoOriginal,
          sku: r.sku ? String(r.sku) : undefined,
          comprimentoUtil: comp,
          larguraUtil: larg,
          alturaUtil: alt,
          pesoKg: peso,
        });
      }
    });

    if (rowsValidas.length > 0) {
      // Otimização: buscar todos os produtos existentes e criar hash para filtrar modificações em memória
      const existingProducts = await db
        .select({ sku: products.sku, descricao: products.descricao, comprimentoUtil: products.comprimentoUtil, larguraUtil: products.larguraUtil, alturaUtil: products.alturaUtil, pesoKg: products.pesoKg })
        .from(products)
        .where(and(eq(products.empresaId, conexao.empresaId), isNotNull(products.sku)));

      const existingMap = new Map<string, string>();
      for (const p of existingProducts) {
        existingMap.set(p.sku as string, JSON.stringify([p.descricao, Number(p.comprimentoUtil), Number(p.larguraUtil), Number(p.alturaUtil), Number(p.pesoKg)]));
      }

      const rowsToProcess = rowsValidas.filter(r => {
        if (!r.sku) return true;
        const existingHash = existingMap.get(r.sku);
        if (!existingHash) return true; // novo produto
        const newHash = JSON.stringify([r.descricao, Number(r.comprimentoUtil), Number(r.larguraUtil), Number(r.alturaUtil), Number(r.pesoKg)]);
        return existingHash !== newHash; // se for igual, pula (false)
      });

      if (rowsToProcess.length > 0) {
        // Processa em chunks para não travar o banco / event loop
        const CHUNK_SIZE = 100;
        for (let i = 0; i < rowsToProcess.length; i += CHUNK_SIZE) {
          const chunk = rowsToProcess.slice(i, i + CHUNK_SIZE);
          const batchResult = await upsertProductsBatch(chunk);
          result.inserted += batchResult.inserted;
          result.updated += batchResult.updated;
          result.errors.push(...batchResult.errors);
          
          // Yield the event loop to prevent blocking if there are many chunks
          if (i + CHUNK_SIZE < rowsToProcess.length) {
            await new Promise(res => setTimeout(res, 50));
          }
        }
      }
      result.errors = [...rowErrors, ...result.errors];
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
