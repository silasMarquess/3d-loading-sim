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
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const faceObrigatoriaCimaEnum = pgEnum("face_obrigatoria_cima", [
  "TOP",
  "BOTTOM",
  "ANY",
]);

// Tabelas

export const vehicles = pgTable("vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  descricao: text("descricao").notNull(),
  comprimentoUtil: decimal("comprimento_util").notNull(),
  larguraUtil: decimal("largura_util").notNull(),
  alturaUtil: decimal("altura_util").notNull(),
  capacidadeKg: decimal("capacidade_kg"),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  sku: text("sku").unique(),
  descricao: text("descricao").notNull(),
  comprimentoUtil: decimal("comprimento_util").notNull(),
  larguraUtil: decimal("largura_util").notNull(),
  alturaUtil: decimal("altura_util").notNull(),
  paddingLogisticoMm: decimal("padding_logistico_mm"),
  pesoKg: decimal("peso_kg").notNull(),
  podeDeitar: boolean("pode_deitar").default(false),
  podeDeLado: boolean("pode_de_lado").default(false),
  faceObrigatoriaCima: faceObrigatoriaCimaEnum("face_obrigatoria_cima").default(
    "ANY"
  ),
  limiteCargaSobreProdutoKg: decimal("limite_carga_sobre_produto_kg"),
});

export const cidades = pgTable("cidades", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  estado: text("estado").notNull(),
  lat: decimal("lat"),
  lng: decimal("lng"),
});

export const clientes = pgTable("clientes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  cidadeId: uuid("cidade_id").references(() => cidades.id, { onDelete: "set null" }),
  endereco: text("endereco"),
  lat: decimal("lat"),
  lng: decimal("lng"),
});

export const carregamentos = pgTable("carregamentos", {
  id: uuid("id").primaryKey().defaultRandom(),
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
});

// Relacionamentos (Drizzle Relations)

export const cidadesRelations = relations(cidades, ({ many }) => ({
  clientes: many(clientes),
}));

export const clientesRelations = relations(clientes, ({ one, many }) => ({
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
