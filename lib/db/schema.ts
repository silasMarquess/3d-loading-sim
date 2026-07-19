import {
  pgTable,
  uuid,
  text,
  decimal,
  boolean,
  pgEnum,
  integer,
  timestamp,
  json,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ───────────────────────────────────────────────────────────────────

export const setorEmpresaEnum = pgEnum("setor_empresa", [
  "moveis",
  "colchoes",
  "eletronicos",
  "alimentos",
  "farmaceutico",
  "textil",
  "outros",
]);

export const statusEmpresaEnum = pgEnum("status_empresa", [
  "pendente",
  "ativo",
  "suspenso",
]);

export const tipoConexaoEnum = pgEnum("tipo_conexao", ["database", "csv"]);

export const tipoBancoEnum = pgEnum("tipo_banco", [
  "sqlserver",
  "postgresql",
  "mysql",
  "oracle",
  "firebird",
]);

export const statusPedidoEnum = pgEnum("status_pedido", [
  "pendente",      // importado, aguardando review
  "com_erros",     // produto ou cliente sem match
  "pronto",        // todos os itens resolvidos, pronto para rota
  "em_rota",       // rota de carregamento gerada
  "concluido",     // carregamento finalizado
]);

export const statusImportacaoEnum = pgEnum("status_importacao", [
  "running",
  "success",
  "error",
]);

// ─── Empresas ─────────────────────────────────────────────────────────────────

export const empresas = pgTable("empresas", {
  id: uuid("id").primaryKey().defaultRandom(),
  nomeFantasia: text("nome_fantasia").notNull(),
  razaoSocial: text("razao_social").notNull(),
  cnpj: text("cnpj").notNull().unique(),
  setor: setorEmpresaEnum("setor").notNull(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  emailVerificado: boolean("email_verificado").notNull().default(false),
  status: statusEmpresaEnum("status").notNull().default("pendente"),
  // Endereço
  rua: text("rua"),
  numero: text("numero"),
  cep: text("cep"),
  cidade: text("cidade"),
  estado: text("estado"),
  lat: decimal("lat"),
  lng: decimal("lng"),
  corPrimaria: text("cor_primaria").default("#ea580c"),
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Verificação de E-mail ────────────────────────────────────────────────────

export const emailVerificacoes = pgTable("email_verificacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  empresaId: uuid("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  codigo: text("codigo").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usadoEm: timestamp("usado_em"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Veículos ─────────────────────────────────────────────────────────────────

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").references(() => empresas.id, {
      onDelete: "set null",
    }),
    descricao: text("descricao").notNull(),
    placa: text("placa"),
    renavam: text("renavam"),
    comprimentoUtil: decimal("comprimento_util").notNull(),
    larguraUtil: decimal("largura_util").notNull(),
    alturaUtil: decimal("altura_util").notNull(),
    capacidadeKg: decimal("capacidade_kg"),
    consumoMedio: decimal("consumo_medio"),
    imagemUrl: text("imagem_url"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("vehicles_empresa_idx").on(t.empresaId),
    // Upsert por descricao dentro da empresa
    uniqueIndex("vehicles_descricao_empresa_uidx").on(t.descricao, t.empresaId),
  ]
);

// ─── Produtos ─────────────────────────────────────────────────────────────────

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  empresaId: uuid("empresa_id").references(() => empresas.id, { onDelete: "cascade" }),
  sku: text("sku"),
  descricao: text("descricao").notNull(),
  comprimentoUtil: decimal("comprimento_util").notNull(),
  larguraUtil: decimal("largura_util").notNull(),
  alturaUtil: decimal("altura_util").notNull(),
  pesoKg: decimal("peso_kg").notNull(),
  // Support for Multi-volume Kits
  isKit: boolean("is_kit").default(false),
  kitVolumesJson: json("kit_volumes_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
    index("products_empresa_idx").on(t.empresaId),
    // Upsert por SKU (quando existe) ou por descricao exata dentro da empresa
    uniqueIndex("products_sku_empresa_uidx").on(t.sku, t.empresaId),
    uniqueIndex("products_descricao_empresa_uidx").on(t.descricao, t.empresaId),
  ]
);

// ─── Cidades ──────────────────────────────────────────────────────────────────

export const cidades = pgTable("cidades", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  estado: text("estado").notNull(),
  lat: decimal("lat"),
  lng: decimal("lng"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Clientes ─────────────────────────────────────────────────────────────────

export const clientes = pgTable(
  "clientes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").references(() => empresas.id, {
      onDelete: "cascade",
    }),
    codigoErp: text("codigo_erp"), // Código no ERP de origem (para upsert)
    nome: text("nome").notNull(),
    cidadeId: uuid("cidade_id").references(() => cidades.id, {
      onDelete: "set null",
    }),
    endereco: text("endereco"),
    bairro: text("bairro"),
    cidade: text("cidade"),
    estado: text("estado"),
    cep: text("cep"),
    lat: decimal("lat"),
    lng: decimal("lng"),
    semCoordenadas: boolean("sem_coordenadas").notNull().default(false), // Flag: importado sem lat/lng
    geocodificadoEm: timestamp("geocodificado_em"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("clientes_empresa_idx").on(t.empresaId),
    // Upsert por codigoErp dentro da empresa
    uniqueIndex("clientes_erp_empresa_uidx").on(t.codigoErp, t.empresaId),
  ]
);

// ─── Empresa Conexões (ERP Integration) ──────────────────────────────────────

export const empresaConexoes = pgTable("empresa_conexoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  empresaId: uuid("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  tipo: tipoConexaoEnum("tipo").notNull(),
  nome: text("nome").notNull(),
  ativo: boolean("ativo").notNull().default(true),
  tipoBanco: tipoBancoEnum("tipo_banco"),            // sqlserver, mysql, etc.
  config: jsonb("config"),                           // Credenciais criptografadas
  mapeamentoColunas: jsonb("mapeamento_colunas"),    // De-Para tabelas/colunas ERP
  filtroStatus: jsonb("filtro_status"),              // Status do ERP a importar ex: ['APROVADO']
  syncIntervalMinutos: integer("sync_interval_minutos").default(15),
  ultimaSincronizacao: timestamp("ultima_sincronizacao"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ─── Log de Importações ───────────────────────────────────────────────────────

export const importacoes = pgTable("importacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  conexaoId: uuid("conexao_id").references(() => empresaConexoes.id, {
    onDelete: "set null",
  }),
  empresaId: uuid("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  status: statusImportacaoEnum("status").notNull().default("running"),
  totalRegistros: integer("total_registros").default(0),
  erros: jsonb("erros"),
  iniciadoEm: timestamp("iniciado_em").notNull().defaultNow(),
  finalizadoEm: timestamp("finalizado_em"),
});

// ─── Pedidos (importados do ERP) ─────────────────────────────────────────────

export const pedidos = pgTable(
  "pedidos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    conexaoId: uuid("conexao_id").references(() => empresaConexoes.id, {
      onDelete: "set null",
    }),
    // Identificador único no ERP de origem
    erpId: text("erp_id").notNull(),
    clienteNome: text("cliente_nome"),
    clienteErpId: text("cliente_erp_id"),
    // Após match com nosso catálogo
    clienteId: uuid("cliente_id").references(() => clientes.id, {
      onDelete: "set null",
    }),
    carregamentoId: uuid("carregamento_id").references(() => carregamentos.id, {
      onDelete: "set null",
    }),
    dataEmissao: timestamp("data_emissao"),
    statusErp: text("status_erp"),    // Status original no ERP
    status: statusPedidoEnum("status").notNull().default("pendente"),
    observacao: text("observacao"),
    isSaldo: boolean("is_saldo").notNull().default(false), // Pedido gerado por saldo de cubagem
    pedidoOrigemId: uuid("pedido_origem_id"), // FK para o pedido original (self-ref, definida abaixo via relations)
    dadosOriginaisJson: jsonb("dados_originais_json"), // Row completa do ERP (auditoria)
    errosJson: jsonb("erros_json"),                    // Erros de match
    importadoEm: timestamp("importado_em").notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("pedidos_erp_empresa_conexao_uidx").on(t.erpId, t.empresaId, t.conexaoId),
    index("pedidos_empresa_idx").on(t.empresaId),
    index("pedidos_status_idx").on(t.status),
    index("pedidos_conexao_idx").on(t.conexaoId),
  ]
);

export const pedidoItens = pgTable("pedido_itens", {
  id: uuid("id").primaryKey().defaultRandom(),
  pedidoId: uuid("pedido_id")
    .notNull()
    .references(() => pedidos.id, { onDelete: "cascade" }),
  // Dados brutos do ERP
  produtoErpCodigo: text("produto_erp_codigo"),
  produtoErpDescricao: text("produto_erp_descricao"),
  quantidade: integer("quantidade").notNull().default(1),
  ordemEntrega: integer("ordem_entrega"),
  // Após match com nosso catálogo de produtos
  produtoId: uuid("produto_id").references(() => products.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Carregamentos ────────────────────────────────────────────────────────────

export const carregamentos = pgTable("carregamentos", {
  id: uuid("id").primaryKey().defaultRandom(),
  empresaId: uuid("empresa_id").references(() => empresas.id, {
    onDelete: "set null",
  }),
  idVeiculo: uuid("id_veiculo")
    .notNull()
    .references(() => vehicles.id, { onDelete: "restrict" }),
  dataSaida: timestamp("data_saida"),
  status: text("status").notNull().default("planejamento"),
  rotaJson: json("rota_json"),
  listaProdutosJson: json("lista_produtos_json"),
  ocupacaoFinal: decimal("ocupacao_final"),
  dataGeracaoRoteiro: timestamp("data_geracao_roteiro")
    .notNull()
    .defaultNow(),
  statusAvaria: boolean("status_avaria").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const carregamentoItens = pgTable("carregamento_itens", {
  id: uuid("id").primaryKey().defaultRandom(),
  carregamentoId: uuid("carregamento_id")
    .notNull()
    .references(() => carregamentos.id, { onDelete: "cascade" }),
  produtoId: uuid("produto_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  clienteId: uuid("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "restrict" }),
  quantidade: integer("quantidade").notNull().default(1),
  ordemDescarga: integer("ordem_descarga").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ─── Relacionamentos ──────────────────────────────────────────────────────────

export const empresasRelations = relations(empresas, ({ many }) => ({
  products: many(products),
  clientes: many(clientes),
  conexoes: many(empresaConexoes),
  importacoes: many(importacoes),
  emailVerificacoes: many(emailVerificacoes),
}));

export const cidadesRelations = relations(cidades, ({ many }) => ({
  clientes: many(clientes),
}));

export const clientesRelations = relations(clientes, ({ one, many }) => ({
  empresa: one(empresas, {
    fields: [clientes.empresaId],
    references: [empresas.id],
  }),
  cidade: one(cidades, {
    fields: [clientes.cidadeId],
    references: [cidades.id],
  }),
  carregamentoItens: many(carregamentoItens),
}));

export const carregamentosRelations = relations(carregamentos, ({ one, many }) => ({
  veiculo: one(vehicles, {
    fields: [carregamentos.idVeiculo],
    references: [vehicles.id],
  }),
  itens: many(carregamentoItens),
  pedidos: many(pedidos),
}));

export const carregamentoItensRelations = relations(carregamentoItens, ({ one }) => ({
  carregamento: one(carregamentos, {
    fields: [carregamentoItens.carregamentoId],
    references: [carregamentos.id],
  }),
  produto: one(products, {
    fields: [carregamentoItens.produtoId],
    references: [products.id],
  }),
  cliente: one(clientes, {
    fields: [carregamentoItens.clienteId],
    references: [clientes.id],
  }),
}));

export const empresaConexoesRelations = relations(empresaConexoes, ({ one, many }) => ({
  empresa: one(empresas, {
    fields: [empresaConexoes.empresaId],
    references: [empresas.id],
  }),
  importacoes: many(importacoes),
  pedidos: many(pedidos),
}));

export const importacoesRelations = relations(importacoes, ({ one }) => ({
  empresa: one(empresas, {
    fields: [importacoes.empresaId],
    references: [empresas.id],
  }),
  conexao: one(empresaConexoes, {
    fields: [importacoes.conexaoId],
    references: [empresaConexoes.id],
  }),
}));

export const emailVerificacoesRelations = relations(emailVerificacoes, ({ one }) => ({
  empresa: one(empresas, {
    fields: [emailVerificacoes.empresaId],
    references: [empresas.id],
  }),
}));

export const pedidosRelations = relations(pedidos, ({ one, many }) => ({
  empresa: one(empresas, {
    fields: [pedidos.empresaId],
    references: [empresas.id],
  }),
  conexao: one(empresaConexoes, {
    fields: [pedidos.conexaoId],
    references: [empresaConexoes.id],
  }),
  cliente: one(clientes, {
    fields: [pedidos.clienteId],
    references: [clientes.id],
  }),
  carregamento: one(carregamentos, {
    fields: [pedidos.carregamentoId],
    references: [carregamentos.id],
  }),
  itens: many(pedidoItens),
}));

export const pedidoItensRelations = relations(pedidoItens, ({ one }) => ({
  pedido: one(pedidos, {
    fields: [pedidoItens.pedidoId],
    references: [pedidos.id],
  }),
  produto: one(products, {
    fields: [pedidoItens.produtoId],
    references: [products.id],
  }),
}));
