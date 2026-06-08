/**
 * Query Builder Dinâmico — constrói SQL a partir do mapeamento configurado pelo usuário.
 * O mapeamento é salvo em empresa_conexoes.mapeamento_colunas como JSON.
 */

export interface MapeamentoConexao {
  entidade?: "pedidos" | "clientes" | "produtos"; // Qual entidade esta conexão importa (default: pedidos)
  queryLivre?: string; // Query SQL customizada (se preenchida, ignora a montagem dinâmica para pedidos; obrigatória para clientes/produtos)
  extrairDimensoesDescricao?: boolean; // Se deve tentar parsear as dimensões da descrição do produto
  ordemDimensoes?: "CxLxA" | "LxCxA" | "AxLxC"; // Formato das dimensões na descrição
  pedidos?: {
    tabela: string;
    colunas: {
      id: string;           // ex: "cd_pedido"
      data: string;         // ex: "dt_emissao"
      status?: string;      // ex: "ds_status"
      clienteId?: string;   // ex: "cd_cliente"
      clienteNome?: string; // ex: "nm_cliente"
      observacao?: string;  // ex: "obs_pedido"
    };
  };
  itens?: {
    tabela: string;
    fkPedido: string;       // ex: "cd_pedido" (coluna que faz join com pedidos)
    colunas: {
      produtoCodigo: string;      // ex: "cd_produto"
      produtoDescricao?: string;  // ex: "ds_produto"
      quantidade: string;         // ex: "qt_solicitada"
      ordemEntrega?: string;      // ex: "nr_sequencia"
    };
  };
  filtroStatus?: string[];  // ex: ["APROVADO", "FATURADO"]
}

/**
 * Constrói a query de sync incremental.
 * Busca apenas pedidos mais novos que ultimaSincronizacao (null = todos).
 */
export function buildOrderSyncQuery(
  mapeamento: MapeamentoConexao,
  ultimaSincronizacao: Date | null,
  tipoBanco: "sqlserver" | "postgresql" | "mysql" | "oracle" | "firebird" = "sqlserver"
): string {
  const iso = ultimaSincronizacao ? ultimaSincronizacao.toISOString() : "1900-01-01T00:00:00.000Z";

  // Se o usuário forneceu uma query livre, apenas aplicamos o replace da data e retornamos
  if (mapeamento.queryLivre && mapeamento.queryLivre.trim() !== "") {
    return mapeamento.queryLivre
      .replace(/\{\{DATA_CORTE\}\}/g, iso)
      .replace(/\{\{DATA_CORTE_SIMPLES\}\}/g, iso.replace("T", " ").replace("Z", ""))
      .trim();
  }

  if (!mapeamento.pedidos || !mapeamento.itens) {
    throw new Error("Mapeamento visual de pedidos incompleto.");
  }

  const { pedidos: p, itens: i } = mapeamento;

  const selectCols = [
    `p.${p.colunas.id}               AS erpId`,
    `p.${p.colunas.data}             AS dataEmissao`,
    p.colunas.status    ? `p.${p.colunas.status}     AS statusErp`    : null,
    p.colunas.clienteId ? `p.${p.colunas.clienteId}  AS clienteErpId` : null,
    p.colunas.clienteNome ? `p.${p.colunas.clienteNome} AS clienteNome` : null,
    p.colunas.observacao  ? `p.${p.colunas.observacao} AS observacao`   : null,
    `i.${i.colunas.produtoCodigo}    AS produtoCodigo`,
    i.colunas.produtoDescricao ? `i.${i.colunas.produtoDescricao} AS produtoDescricao` : null,
    `i.${i.colunas.quantidade}       AS quantidade`,
    i.colunas.ordemEntrega ? `i.${i.colunas.ordemEntrega} AS ordemEntrega` : null,
  ].filter(Boolean).join(",\n      ");

  const whereClauses: string[] = [];

  // Filtro de data incremental — sintaxe varia por banco
  if (ultimaSincronizacao) {
    const dateFilter: Record<typeof tipoBanco, string> = {
      sqlserver:  `p.${p.colunas.data} > '${iso}'`,
      postgresql: `p.${p.colunas.data} > '${iso}'::timestamptz`,
      mysql:      `p.${p.colunas.data} > '${iso}'`,
      oracle:     `p.${p.colunas.data} > TIMESTAMP '${iso.replace("T", " ").replace("Z", "")}'`,
      firebird:   `p.${p.colunas.data} > '${iso.replace("T", " ").replace("Z", "")}'`,
    };
    whereClauses.push(dateFilter[tipoBanco]);
  }

  // Filtro de status (ex: WHERE status IN ('APROVADO','FATURADO'))
  if (mapeamento.filtroStatus?.length && p.colunas.status) {
    const statusList = mapeamento.filtroStatus.map((s) => `'${s}'`).join(", ");
    whereClauses.push(`p.${p.colunas.status} IN (${statusList})`);
  }

  const whereClause = whereClauses.length > 0
    ? `WHERE ${whereClauses.join("\n        AND ")}`
    : "";

  const noLock = tipoBanco === "sqlserver" ? " WITH (NOLOCK)" : "";

  // ORDER BY data — garante que processamos em ordem cronológica
  return `
    SELECT
      ${selectCols}
    FROM ${p.tabela} p${noLock}
    INNER JOIN ${i.tabela} i${noLock}
      ON i.${i.fkPedido} = p.${p.colunas.id}
    ${whereClause}
    ORDER BY p.${p.colunas.data} ASC
  `.trim();
}

/**
 * Agrupa linhas de resultado por pedido (N itens por pedido → 1 objeto com array de itens)
 */
export function groupRowsByOrder(rows: Record<string, unknown>[]) {
  const map = new Map<string, { header: Record<string, unknown>; itens: Record<string, unknown>[] }>();

  for (const row of rows) {
    const erpId = String(row.erpId);
    if (!map.has(erpId)) {
      map.set(erpId, { header: row, itens: [] });
    }
    map.get(erpId)!.itens.push(row);
  }

  return Array.from(map.values());
}
