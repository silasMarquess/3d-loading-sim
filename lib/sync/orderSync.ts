/**
 * Motor de Sincronização de Pedidos ERP.
 *
 * Fluxo:
 * 1. Conecta ao banco externo (SQL Server, MySQL, etc.)
 * 2. Busca pedidos novos via query dinâmica (incremental por ultima_sincronizacao)
 * 3. Faz match de produto e cliente contra nosso catálogo
 * 4. Persiste pedidos e itens no nosso banco
 * 5. Notifica o usuário de erros de match
 * 6. Atualiza ultima_sincronizacao
 */

import { eq, and, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  empresaConexoes,
  pedidos,
  pedidoItens,
  products,
  clientes,
} from "@/lib/db/schema";
import { createConnector, type ConexaoConfig } from "@/lib/connectors";
import { buildOrderSyncQuery, groupRowsByOrder, type MapeamentoConexao } from "./queryBuilder";
import { decryptCredentials } from "@/lib/sync/crypto";

export interface SyncErro {
  tipo: "produto_sem_match" | "cliente_sem_match" | "query_error" | "conexao_error";
  erpId?: string;
  detalhe: string;
}

export interface SyncResult {
  pedidosNovos: number;
  pedidosAtualizados: number;
  pedidosIgnorados: number; // já existiam ou ignorados por regra
  erros: SyncErro[];
}

/**
 * Executa a sincronização para uma conexão específica.
 */
export async function syncPedidos(conexaoId: string): Promise<SyncResult> {
  const result: SyncResult = { pedidosNovos: 0, pedidosAtualizados: 0, pedidosIgnorados: 0, erros: [] };

  // 1. Carrega a configuração da conexão
  const [conexao] = await db
    .select()
    .from(empresaConexoes)
    .where(
      and(
        eq(empresaConexoes.id, conexaoId),
        eq(empresaConexoes.ativo, true),
      )
    )
    .limit(1);

  if (!conexao) throw new Error(`Conexão ${conexaoId} não encontrada ou inativa`);
  if (!conexao.config || !conexao.mapeamentoColunas) {
    throw new Error(`Conexão ${conexaoId} sem configuração ou mapeamento`);
  }

  const rawConfig = conexao.config as Record<string, unknown>;
  const mapeamento = conexao.mapeamentoColunas as MapeamentoConexao;

  // Descriptografa as credenciais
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
    // 2. Busca pedidos novos
    const query = buildOrderSyncQuery(
      mapeamento,
      conexao.ultimaSincronizacao,
      connConfig.tipoBanco
    );

    let rows: Record<string, unknown>[];
    try {
      rows = await connector.executeQuery(query);
    } catch (err) {
      result.erros.push({
        tipo: "query_error",
        detalhe: `Erro ao executar query no ERP: ${err instanceof Error ? err.message : String(err)}`,
      });
      return result;
    }

    if (rows.length === 0) {
      return result; // Nada novo
    }

    // 3. Agrupa por pedido (N linhas de itens → 1 pedido com itens[])
    const pedidosAgrupados = groupRowsByOrder(rows);

    // 4. Persiste cada pedido
    for (const { header, itens: itensDoPedido } of pedidosAgrupados) {
      const erpId = String(header.erpId);

      // 4a. Tenta match do cliente
      let clienteId: string | null = null;
      if (header.clienteErpId || header.clienteNome) {
        clienteId = await findCliente(
          conexao.empresaId!,
          header.clienteErpId ? String(header.clienteErpId) : null,
          header.clienteNome ? String(header.clienteNome) : null
        );

        if (!clienteId) {
          result.erros.push({
            tipo: "cliente_sem_match",
            erpId,
            detalhe: `Cliente ERP "${header.clienteErpId || header.clienteNome}" não encontrado no catálogo`,
          });
        }
      }

      // 4b. Verifica se o pedido já existe
      const [pedidoExistente] = await db
        .select({ id: pedidos.id, status: pedidos.status })
        .from(pedidos)
        .where(
          and(
            eq(pedidos.empresaId, conexao.empresaId!),
            eq(pedidos.erpId, erpId)
          )
        )
        .limit(1);

      let pedidoIdParaItens: string;

      if (pedidoExistente) {
        // Bloqueia atualizações para pedidos em rota ou concluídos
        if (pedidoExistente.status === "em_rota" || pedidoExistente.status === "concluido") {
          result.pedidosIgnorados++;
          console.warn(`[sync] Pedido ${erpId} ignorado pois está com status '${pedidoExistente.status}'`);
          continue;
        }

        // Faz update dos dados principais
        await db
          .update(pedidos)
          .set({
            clienteNome: header.clienteNome ? String(header.clienteNome) : null,
            clienteErpId: header.clienteErpId ? String(header.clienteErpId) : null,
            clienteId,
            dataEmissao: header.dataEmissao ? new Date(String(header.dataEmissao)) : null,
            statusErp: header.statusErp ? String(header.statusErp) : null,
            observacao: header.observacao ? String(header.observacao) : null,
            dadosOriginaisJson: header,
            status: clienteId ? "pendente" : "com_erros", // Será reavaliado no passo 4d
          })
          .where(eq(pedidos.id, pedidoExistente.id));

        // Deleta itens antigos para recriá-los limpos
        await db.delete(pedidoItens).where(eq(pedidoItens.pedidoId, pedidoExistente.id));
        
        pedidoIdParaItens = pedidoExistente.id;
        result.pedidosAtualizados++;
      } else {
        // Insere pedido novo
        const [pedidoInserido] = await db
          .insert(pedidos)
          .values({
            empresaId: conexao.empresaId!,
            conexaoId: conexao.id,
            erpId,
            clienteNome: header.clienteNome ? String(header.clienteNome) : null,
            clienteErpId: header.clienteErpId ? String(header.clienteErpId) : null,
            clienteId,
            dataEmissao: header.dataEmissao ? new Date(String(header.dataEmissao)) : null,
            statusErp: header.statusErp ? String(header.statusErp) : null,
            observacao: header.observacao ? String(header.observacao) : null,
            dadosOriginaisJson: header,
            status: clienteId ? "pendente" : "com_erros",
          })
          .returning({ id: pedidos.id });
          
        pedidoIdParaItens = pedidoInserido.id;
        result.pedidosNovos++;
      }

      let todosProdutosResolvidos = clienteId !== null;

      // 4c. Insere itens com match de produto
      for (let idx = 0; idx < itensDoPedido.length; idx++) {
        const item = itensDoPedido[idx];
        const produtoCodigo = item.produtoCodigo ? String(item.produtoCodigo) : null;
        const produtoDescricao = item.produtoDescricao ? String(item.produtoDescricao) : null;

        // Match: tenta pelo SKU primeiro, depois pela descrição
        let produtoId: string | null = null;
        if (produtoCodigo || produtoDescricao) {
          const matchResult = await findProduto(
            conexao.empresaId!,
            produtoCodigo,
            produtoDescricao
          );
          if (matchResult) {
            produtoId = matchResult;
          } else {
            todosProdutosResolvidos = false;
            result.erros.push({
              tipo: "produto_sem_match",
              erpId,
              detalhe: `Produto "${produtoDescricao ?? produtoCodigo}" não encontrado no catálogo`,
            });
          }
        }

        await db.insert(pedidoItens).values({
          pedidoId: pedidoIdParaItens,
          produtoErpCodigo: produtoCodigo,
          produtoErpDescricao: produtoDescricao,
          quantidade: item.quantidade ? Number(item.quantidade) : 1,
          ordemEntrega: item.ordemEntrega ? Number(item.ordemEntrega) : idx + 1,
          produtoId,
        });
      }

      // 4d. Atualiza status do pedido e salva erros
      const pedidoErros = result.erros.filter((e) => e.erpId === erpId);
      await db
        .update(pedidos)
        .set({
          status: todosProdutosResolvidos && clienteId ? "pronto" : "com_erros",
          errosJson: pedidoErros.length > 0 ? pedidoErros : null,
          atualizadoEm: new Date(),
        })
        .where(eq(pedidos.id, pedidoIdParaItens));
    }

    // 5. Atualiza timestamp da última sincronização
    await db
      .update(empresaConexoes)
      .set({ ultimaSincronizacao: new Date() })
      .where(eq(empresaConexoes.id, conexaoId));

  } finally {
    await connector.close();
  }

  return result;
}

/**
 * Executa sync para TODAS as conexões de banco ativas.
 * Usado pelo cron job.
 */
export async function syncAllConexoes(): Promise<void> {
  const conexoesAtivas = await db
    .select({ id: empresaConexoes.id, nome: empresaConexoes.nome })
    .from(empresaConexoes)
    .where(
      and(
        eq(empresaConexoes.ativo, true),
        eq(empresaConexoes.tipo, "database"),
      )
    );

  for (const conexao of conexoesAtivas) {
    try {
      const result = await syncPedidos(conexao.id);
      console.log(
        `[sync] ${conexao.nome}: ${result.pedidosNovos} novos, ${result.pedidosIgnorados} ignorados, ${result.erros.length} erros`
      );
    } catch (err) {
      console.error(`[sync] Falha na conexão "${conexao.nome}":`, err instanceof Error ? err.message : err);
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function findProduto(
  empresaId: string,
  sku: string | null,
  descricao: string | null
): Promise<string | null> {
  // Tenta match por SKU
  if (sku) {
    const cleanSku = sku.trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSku);
    const [bysku] = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.empresaId, empresaId),
          isUuid
            ? or(eq(products.sku, cleanSku), eq(products.id, cleanSku))
            : eq(products.sku, cleanSku)
        )
      )
      .limit(1);
    if (bysku) return bysku.id;
  }

  // Tenta match por descrição (case-insensitive, trim de espaços extras do ERP)
  if (descricao) {
    const { ilike } = await import("drizzle-orm");
    const descricaoTrimmed = descricao.trim();
    const [byDesc] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.empresaId, empresaId), ilike(products.descricao, descricaoTrimmed)))
      .limit(1);
    if (byDesc) return byDesc.id;
  }

  return null;
}

async function findCliente(
  empresaId: string,
  codigoErp: string | null,
  nome: string | null
): Promise<string | null> {
  // Tenta match por código ERP ou ID
  if (codigoErp) {
    const cleanErp = codigoErp.trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanErp);
    const [byCode] = await db
      .select({ id: clientes.id })
      .from(clientes)
      .where(
        and(
          eq(clientes.empresaId, empresaId),
          isUuid
            ? or(eq(clientes.codigoErp, cleanErp), eq(clientes.id, cleanErp))
            : eq(clientes.codigoErp, cleanErp)
        )
      )
      .limit(1);
    if (byCode) return byCode.id;
  }

  // Fallback: Tenta match por nome (case-insensitive, trim de espaços extras)
  if (nome) {
    const { ilike } = await import("drizzle-orm");
    const nomeTrimmed = nome.trim();
    const [byName] = await db
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.empresaId, empresaId), ilike(clientes.nome, nomeTrimmed)))
      .limit(1);
    if (byName) return byName.id;
  }

  return null;
}

// ─── Re-processamento de Pedidos com Erro ────────────────────────────────────

export interface ReprocessResult {
  pedidosAnalisados: number;
  pedidosResolvidos: number;   // Foram de com_erros para pronto
  pedidosParciais: number;     // Resolveram parte dos erros mas ainda têm pendências
  pedidosSemMelhora: number;   // Continua sem encontrar cliente/produto
}

/**
 * Varre todos os pedidos com status "com_erros" de uma empresa e
 * tenta re-linkar clientes e produtos usando o catálogo atual.
 */
export async function reprocessPedidosComErro(empresaId: string): Promise<ReprocessResult> {
  const result: ReprocessResult = {
    pedidosAnalisados: 0,
    pedidosResolvidos: 0,
    pedidosParciais: 0,
    pedidosSemMelhora: 0,
  };

  // Busca todos os pedidos com erros desta empresa
  const pedidosComErro = await db
    .select()
    .from(pedidos)
    .where(and(
      eq(pedidos.empresaId, empresaId),
      eq(pedidos.status, "com_erros")
    ));

  result.pedidosAnalisados = pedidosComErro.length;

  for (const pedido of pedidosComErro) {
    const novosErros: SyncErro[] = [];
    let clienteId = pedido.clienteId;

    // 1. Tenta resolver cliente se ainda não está linkado
    if (!clienteId && (pedido.clienteErpId || pedido.clienteNome)) {
      clienteId = await findCliente(
        empresaId,
        pedido.clienteErpId,
        pedido.clienteNome
      );

      if (!clienteId) {
        novosErros.push({
          tipo: "cliente_sem_match",
          erpId: pedido.erpId,
          detalhe: `Cliente ERP "${pedido.clienteErpId || pedido.clienteNome}" não encontrado no catálogo`,
        });
      }
    }

    // 2. Re-processa itens sem produto linkado
    const itensDoPedido = await db
      .select()
      .from(pedidoItens)
      .where(eq(pedidoItens.pedidoId, pedido.id));

    let todosItensResolvidos = itensDoPedido.length > 0;

    for (const item of itensDoPedido) {
      if (item.produtoId) continue; // Já estava resolvido

      const produtoId = await findProduto(
        empresaId,
        item.produtoErpCodigo,
        item.produtoErpDescricao
      );

      if (produtoId) {
        await db
          .update(pedidoItens)
          .set({ produtoId })
          .where(eq(pedidoItens.id, item.id));
      } else {
        todosItensResolvidos = false;
        novosErros.push({
          tipo: "produto_sem_match",
          erpId: pedido.erpId,
          detalhe: `Produto "${item.produtoErpDescricao ?? item.produtoErpCodigo}" não encontrado no catálogo`,
        });
      }
    }

    // 3. Atualiza status do pedido
    const tudo = clienteId && todosItensResolvidos;
    const nada = !clienteId && !todosItensResolvidos && novosErros.length >= (pedido.errosJson as SyncErro[] ?? []).length;

    const novoStatus = tudo ? "pronto" : "com_erros";

    await db
      .update(pedidos)
      .set({
        clienteId,
        status: novoStatus,
        errosJson: novosErros.length > 0 ? novosErros : null,
        atualizadoEm: new Date(),
      })
      .where(eq(pedidos.id, pedido.id));

    if (tudo) result.pedidosResolvidos++;
    else if (!nada) result.pedidosParciais++;
    else result.pedidosSemMelhora++;
  }

  return result;
}
