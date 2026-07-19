"use server";

import { db } from "../db";
import { pedidos, clientes, pedidoItens, products, cidades } from "../db/schema";
import { getSession } from "../auth/session";
import { eq, desc, and, or, sql, inArray } from "drizzle-orm";

export async function getPedidos(carregamentoId?: string) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  if (!empresaId) return [];

  const whereClause = carregamentoId
    ? and(
        eq(pedidos.empresaId, empresaId),
        or(
          inArray(pedidos.status, ["pendente", "com_erros", "pronto"]),
          eq(pedidos.carregamentoId, carregamentoId)
        )
      )
    : and(
        eq(pedidos.empresaId, empresaId),
        inArray(pedidos.status, ["pendente", "com_erros", "pronto"])
      );

  // Busca todos os pedidos
  const records = await db
    .select({
      id: pedidos.id,
      erpId: pedidos.erpId,
      status: pedidos.status,
      dataEmissao: pedidos.dataEmissao,
      clienteNome: pedidos.clienteNome,
      clienteErpId: pedidos.clienteErpId,
      errosJson: pedidos.errosJson,
      isSaldo: pedidos.isSaldo,
      pedidoOrigemId: pedidos.pedidoOrigemId,
      cliente: {
        id: clientes.id,
        nome: clientes.nome,
        lat: clientes.lat,
        lng: clientes.lng,
        cidade: sql<string | null>`COALESCE(${cidades.nome}, ${clientes.cidade})`,
      },
    })
    .from(pedidos)
    .leftJoin(clientes, eq(pedidos.clienteId, clientes.id))
    .leftJoin(cidades, eq(clientes.cidadeId, cidades.id))
    .where(whereClause)
    .orderBy(desc(pedidos.dataEmissao));

  // Para cada pedido, busca o total de itens e detalhes do item para info visual
  const pedidosComItens = await Promise.all(
    records.map(async (p) => {
      const itens = await db
        .select({
          id: pedidoItens.id,
          produtoErpCodigo: pedidoItens.produtoErpCodigo,
          produtoErpDescricao: pedidoItens.produtoErpDescricao,
          quantidade: pedidoItens.quantidade,
          produtoId: pedidoItens.produtoId,
        })
        .from(pedidoItens)
        .where(eq(pedidoItens.pedidoId, p.id));
      
      const totalItens = itens.reduce((acc, curr) => acc + curr.quantidade, 0);
      return { ...p, totalItens, itens };
    })
  );

  return pedidosComItens;
}

export async function resolverErroPedido(
  pedidoId: string,
  clienteId: string | null,
  itensMapeados: { itemId: string; produtoId: string }[]
) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  if (!empresaId) return { success: false, error: "Não autenticado" };

  try {
    // 1. Atualiza o cliente do pedido se informado
    if (clienteId) {
      await db
        .update(pedidos)
        .set({ clienteId, atualizadoEm: new Date() })
        .where(and(eq(pedidos.id, pedidoId), eq(pedidos.empresaId, empresaId)));
    }

    // 2. Atualiza cada item do pedido
    for (const item of itensMapeados) {
      if (item.produtoId) {
        await db
          .update(pedidoItens)
          .set({ produtoId: item.produtoId })
          .where(eq(pedidoItens.id, item.itemId));
      }
    }

    // 3. Verifica se ainda há pendências no pedido
    const [pedido] = await db
      .select({ clienteId: pedidos.clienteId })
      .from(pedidos)
      .where(and(eq(pedidos.id, pedidoId), eq(pedidos.empresaId, empresaId)))
      .limit(1);

    const itensFaltantes = await db
      .select()
      .from(pedidoItens)
      .where(and(eq(pedidoItens.pedidoId, pedidoId), sql`produto_id IS NULL`));

    const totalFaltantes = itensFaltantes.length;
    const temCliente = !!(pedido && pedido.clienteId);
    const tudoPronto = temCliente && totalFaltantes === 0;

    // 4. Salva status e errosJson atualizados
    if (tudoPronto) {
      await db
        .update(pedidos)
        .set({ status: "pronto", errosJson: null, atualizadoEm: new Date() })
        .where(and(eq(pedidos.id, pedidoId), eq(pedidos.empresaId, empresaId)));
    } else {
      const novosErros = [];
      if (!temCliente) {
        novosErros.push({ tipo: "cliente_sem_match", detalhe: "Cliente sem correspondência no catálogo" });
      }
      if (totalFaltantes > 0) {
        novosErros.push({ tipo: "produto_sem_match", detalhe: `${totalFaltantes} itens sem correspondência no catálogo` });
      }
      await db
        .update(pedidos)
        .set({ status: "com_erros", errosJson: novosErros, atualizadoEm: new Date() })
        .where(and(eq(pedidos.id, pedidoId), eq(pedidos.empresaId, empresaId)));
    }

    return { success: true };
  } catch (err) {
    console.error("Erro ao resolver pedido:", err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function getPedidosDetails(pedidoIds: string[]) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  if (!empresaId || !pedidoIds || pedidoIds.length === 0) return [];

  try {
    // 1. Busca os pedidos e seus clientes
    const records = await db
      .select({
        id: pedidos.id,
        erpId: pedidos.erpId,
        cliente: {
          id: clientes.id,
          nome: clientes.nome,
          lat: clientes.lat,
          lng: clientes.lng,
        },
      })
      .from(pedidos)
      .innerJoin(clientes, eq(pedidos.clienteId, clientes.id))
      .where(and(eq(pedidos.empresaId, empresaId), inArray(pedidos.id, pedidoIds)));

    // 2. Busca os itens de cada pedido
    const ordersWithItems = await Promise.all(
      records.map(async (p) => {
        const itens = await db
          .select({
            produtoId: pedidoItens.produtoId,
            quantidade: pedidoItens.quantidade,
          })
          .from(pedidoItens)
          .where(and(eq(pedidoItens.pedidoId, p.id), sql`produto_id IS NOT NULL`));
        
        return {
          ...p,
          itens,
        };
      })
    );

    return ordersWithItems;
  } catch (err) {
    console.error("Erro ao carregar detalhes dos pedidos para roteirização:", err);
    return [];
  }
}

export async function getPedidoCompleto(pedidoId: string) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  if (!empresaId || !pedidoId) return null;

  try {
    const [pedido] = await db
      .select({
        id: pedidos.id,
        erpId: pedidos.erpId,
        status: pedidos.status,
        dataEmissao: pedidos.dataEmissao,
        clienteNome: pedidos.clienteNome,
        clienteErpId: pedidos.clienteErpId,
        cliente: {
          id: clientes.id,
          nome: clientes.nome,
          codigoErp: clientes.codigoErp,
          lat: clientes.lat,
          lng: clientes.lng,
          cidade: sql<string | null>`COALESCE(${cidades.nome}, ${clientes.cidade})`,
        },
      })
      .from(pedidos)
      .leftJoin(clientes, eq(pedidos.clienteId, clientes.id))
      .leftJoin(cidades, eq(clientes.cidadeId, cidades.id))
      .where(and(eq(pedidos.empresaId, empresaId), eq(pedidos.id, pedidoId)))
      .limit(1);

    if (!pedido) return null;

    const itens = await db
      .select({
        id: pedidoItens.id,
        quantidade: pedidoItens.quantidade,
        produtoErpDescricao: pedidoItens.produtoErpDescricao,
        produtoErpCodigo: pedidoItens.produtoErpCodigo,
        produto: {
          id: products.id,
          sku: products.sku,
          descricao: products.descricao,
          comprimentoUtil: products.comprimentoUtil,
          larguraUtil: products.larguraUtil,
          alturaUtil: products.alturaUtil,
          pesoKg: products.pesoKg,
        },
      })
      .from(pedidoItens)
      .leftJoin(products, eq(pedidoItens.produtoId, products.id))
      .where(eq(pedidoItens.pedidoId, pedidoId));

    return { ...pedido, itens };
  } catch (err) {
    console.error("Erro ao buscar pedido completo:", err);
    return null;
  }
}

/**
 * Gera um pedido de saldo a partir de itens que não couberam no caminhão.
 * - Cria um novo pedido clonado do original marcado como isSaldo=true
 * - Se TODA a quantidade de um item não coube → move o item inteiro
 * - Se PARTE da quantidade não coube → reduz o item original e cria um novo item no saldo com a qtd que sobrou
 */
export async function gerarPedidoDeSaldo(params: {
  pedidoOrigemId: string;
  /** Itens que não couberam com a quantidade exata que ficou de fora */
  itensFora: { itemId: string; qtdFora: number }[];
}) {
  const session = await getSession();
  const empresaId = session?.empresaId;
  if (!empresaId) return { success: false, error: "Não autenticado" };

  const { pedidoOrigemId, itensFora } = params;
  if (!itensFora || itensFora.length === 0) {
    return { success: false, error: "Nenhum item informado para o saldo" };
  }

  try {
    // 1. Busca o pedido original
    const [origem] = await db
      .select()
      .from(pedidos)
      .where(and(eq(pedidos.id, pedidoOrigemId), eq(pedidos.empresaId, empresaId)))
      .limit(1);

    if (!origem) return { success: false, error: "Pedido de origem não encontrado" };

    // 2. Busca os itens originais
    const itemIds = itensFora.map(i => i.itemId);
    const itensOriginais = await db
      .select()
      .from(pedidoItens)
      .where(and(
        eq(pedidoItens.pedidoId, pedidoOrigemId),
        inArray(pedidoItens.id, itemIds)
      ));

    if (itensOriginais.length === 0) {
      return { success: false, error: "Itens não encontrados no pedido de origem" };
    }

    // 3. Cria o pedido de saldo (clone do original)
    const erpIdSaldo = `${origem.erpId}-SALDO`;
    const [novoPedido] = await db
      .insert(pedidos)
      .values({
        empresaId: origem.empresaId,
        conexaoId: origem.conexaoId,
        erpId: erpIdSaldo,
        clienteNome: origem.clienteNome,
        clienteErpId: origem.clienteErpId,
        clienteId: origem.clienteId,
        dataEmissao: origem.dataEmissao,
        statusErp: origem.statusErp,
        status: "pronto",
        isSaldo: true,
        pedidoOrigemId: origem.id,
        observacao: `Saldo gerado automaticamente do pedido #${origem.erpId}`,
        importadoEm: new Date(),
        atualizadoEm: new Date(),
      })
      .returning({ id: pedidos.id });

    // 4. Para cada item: move ou divide conforme a quantidade
    for (const { itemId, qtdFora } of itensFora) {
      const itemOriginal = itensOriginais.find(i => i.id === itemId);
      if (!itemOriginal) continue;

      const qtdTotal = itemOriginal.quantidade;
      const qtdFica = qtdTotal - qtdFora;

      if (qtdFica <= 0) {
        // Toda a quantidade não coube → move o item inteiro para o saldo
        await db
          .update(pedidoItens)
          .set({ pedidoId: novoPedido.id })
          .where(eq(pedidoItens.id, itemId));
      } else {
        // Só parte não coube → reduz o item original e cria novo item no saldo
        await db
          .update(pedidoItens)
          .set({ quantidade: qtdFica })
          .where(eq(pedidoItens.id, itemId));

        await db.insert(pedidoItens).values({
          pedidoId: novoPedido.id,
          produtoErpCodigo: itemOriginal.produtoErpCodigo,
          produtoErpDescricao: itemOriginal.produtoErpDescricao,
          quantidade: qtdFora,
          produtoId: itemOriginal.produtoId,
          ordemEntrega: itemOriginal.ordemEntrega,
        });
      }
    }

    // 5. Atualiza timestamp do pedido original
    await db
      .update(pedidos)
      .set({ atualizadoEm: new Date() })
      .where(eq(pedidos.id, pedidoOrigemId));

    return {
      success: true,
      novoPedidoId: novoPedido.id,
      erpIdSaldo,
    };
  } catch (err) {
    console.error("Erro ao gerar pedido de saldo:", err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
