import { db } from "../lib/db/index";
import { sql } from "drizzle-orm";
import * as fs from "fs";
import * as path from "path";
import Papa from "papaparse";
import { extrairDimensoes } from "../lib/importacao/extrairDimensoes";
import { upsertProductsBatch } from "../lib/actions/products";
import { upsertClientsBatch } from "../lib/actions/clients";
import { upsertVehiclesBatch } from "../lib/actions/vehicles";

const TEST_DIR = path.join(__dirname, "../public/test-data/importacao");

// ─── Tipo da entidade e de configuração do teste ──────────────────────────────
type Entidade = "produtos" | "clientes" | "veiculos";

interface TestConfig {
  filename: string;
  entidade: Entidade;
  mapeamento: Record<string, string>;
  extrairDesc?: boolean;
  ordem?: any;
  unidadeDim?: "cm" | "m" | "mm";
  unidadePeso?: "kg" | "g" | "t";
}

const CONFIGS: TestConfig[] = [
  // 👥 Clientes
  {
    filename: "clientes_01_validos.csv",
    entidade: "clientes",
    mapeamento: { nome: "nome", codigoErp: "codigo_erp", endereco: "endereco", lat: "lat", lng: "lng" }
  },
  {
    filename: "clientes_02_sem_erp.csv",
    entidade: "clientes",
    mapeamento: { nome: "nome", codigoErp: "codigo_erp", endereco: "endereco", lat: "lat", lng: "lng" }
  },
  {
    filename: "clientes_03_erros_variados.csv",
    entidade: "clientes",
    mapeamento: { nome: "nome", codigoErp: "codigo_erp", endereco: "endereco", lat: "lat", lng: "lng" }
  },
  {
    filename: "clientes_04_exportacao_erp_real.csv",
    entidade: "clientes",
    mapeamento: { nome: "nome", codigoErp: "codigo_erp", endereco: "endereco", lat: "lat", lng: "lng" }
  },
  // 📦 Produtos
  {
    filename: "produtos_01_dimensoes_cm_separadas.csv",
    entidade: "produtos",
    mapeamento: { sku: "sku", descricao: "descricao", comprimentoUtil: "comprimento_cm", larguraUtil: "largura_cm", alturaUtil: "altura_cm", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_02_dimensoes_metros.csv",
    entidade: "produtos",
    unidadeDim: "m",
    mapeamento: { sku: "sku", descricao: "descricao", comprimentoUtil: "comprimento_m", larguraUtil: "largura_m", alturaUtil: "altura_m", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_03_dimensoes_milimetros.csv",
    entidade: "produtos",
    unidadeDim: "mm",
    mapeamento: { sku: "sku", descricao: "descricao", comprimentoUtil: "comprimento_mm", larguraUtil: "largura_mm", alturaUtil: "altura_mm", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_04_desc_LxCxA_metros.csv",
    entidade: "produtos",
    extrairDesc: true,
    ordem: "L×C×A",
    mapeamento: { sku: "sku", descricao: "descricao", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_05_desc_CxLxA_cm_moveis.csv",
    entidade: "produtos",
    extrairDesc: true,
    ordem: "C×L×A",
    mapeamento: { sku: "sku", descricao: "descricao", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_06_desc_formatos_variados.csv",
    entidade: "produtos",
    extrairDesc: true,
    ordem: "C×L×A",
    mapeamento: { sku: "sku", descricao: "descricao", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_07_erros_completos.csv",
    entidade: "produtos",
    mapeamento: { sku: "sku", descricao: "descricao", comprimentoUtil: "comprimento_cm", larguraUtil: "largura_cm", alturaUtil: "altura_cm", pesoKg: "peso_kg" }
  },
  {
    filename: "produtos_08_exportacao_erp_real.csv",
    entidade: "produtos",
    mapeamento: { sku: "sku", descricao: "descricao", comprimentoUtil: "comprimento_cm", larguraUtil: "largura_cm", alturaUtil: "altura_cm", pesoKg: "peso_kg" }
  },
  // 🚚 Veículos
  {
    filename: "veiculos_01_frota_padrao.csv",
    entidade: "veiculos",
    mapeamento: { descricao: "descricao", comprimentoUtil: "comprimento_cm", larguraUtil: "largura_cm", alturaUtil: "altura_cm", capacidadeKg: "capacidade_kg" }
  },
  {
    filename: "veiculos_02_erros_variados.csv",
    entidade: "veiculos",
    mapeamento: { descricao: "descricao", comprimentoUtil: "comprimento_cm", larguraUtil: "largura_cm", alturaUtil: "altura_cm", capacidadeKg: "capacidade_kg" }
  },
  {
    filename: "veiculos_03_dimensoes_metros.csv",
    entidade: "veiculos",
    unidadeDim: "m",
    mapeamento: { descricao: "descricao", comprimentoUtil: "comprimento_m", larguraUtil: "largura_m", alturaUtil: "altura_m", capacidadeKg: "capacidade_kg" }
  }
];

// Helper conversão
const FATOR_DIMENSAO = { cm: 1, m: 100, mm: 0.1 };
const FATOR_PESO = { kg: 1, g: 0.001, t: 1000 };

function aplicarConversao(valor: string, fator: number): string {
  if (!valor) return "";
  const num = parseFloat(valor.replace(",", "."));
  if (isNaN(num)) return valor;
  return String(Math.round(num * fator * 1000) / 1000);
}

async function runTest(config: TestConfig, empresaId: string) {
  const filePath = path.join(TEST_DIR, config.filename);
  if (!fs.existsSync(filePath)) {
    console.log(`❌ Arquivo não encontrado: ${config.filename}`);
    return { name: config.filename, status: "File missing", valids: 0, warnings: 0, errorsCount: 0 };
  }

  const fileContent = fs.readFileSync(filePath, "utf-8");
  const parsed = Papa.parse(fileContent, { header: true, skipEmptyLines: true, delimiter: ";" });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    console.log(`❌ Erro no parse CSV: ${config.filename}`, parsed.errors);
    return { name: config.filename, status: "CSV Parse Error", valids: 0, warnings: 0, errorsCount: 0 };
  }

  const rawRows = parsed.data as Record<string, string>[];
  const processedRows: Record<string, string>[] = [];

  let valids = 0;
  let warnings = 0;
  let errorsCount = 0;

  const fatorDim = FATOR_DIMENSAO[config.unidadeDim ?? "cm"];
  const fatorPeso = FATOR_PESO[config.unidadePeso ?? "kg"];

  for (let i = 0; i < rawRows.length; i++) {
    const rawRow = rawRows[i];
    const mappedRow: Record<string, string> = {};

    // 1. Mapeamento
    for (const [sysKey, fileCol] of Object.entries(config.mapeamento)) {
      if (fileCol) {
        mappedRow[sysKey] = rawRow[fileCol]?.trim() ?? "";
      } else {
        mappedRow[sysKey] = "";
      }
    }

    // Se campo sku/codigoErp não foi mapeado e existe no csv original, mantemos
    if (!mappedRow.sku && rawRow.SKU) mappedRow.sku = rawRow.SKU.trim();
    if (!mappedRow.codigoErp && rawRow["Cód. ERP"]) mappedRow.codigoErp = rawRow["Cód. ERP"].trim();

    // 2. Extração de dimensões
    const camposExtraidos = new Set<string>();
    if (config.entidade === "produtos" && config.extrairDesc && mappedRow.descricao) {
      const dim = extrairDimensoes(mappedRow.descricao, config.ordem ?? "C×L×A");
      if (dim) {
        mappedRow.comprimentoUtil = String(dim.comprimentoUtil);
        mappedRow.larguraUtil = String(dim.larguraUtil);
        mappedRow.alturaUtil = String(dim.alturaUtil);
        camposExtraidos.add("comprimentoUtil");
        camposExtraidos.add("larguraUtil");
        camposExtraidos.add("alturaUtil");
      }
    }

    // 3. Conversão de unidades
    const camposDim = ["comprimentoUtil", "larguraUtil", "alturaUtil"];
    for (const field of camposDim) {
      if (mappedRow[field] && !camposExtraidos.has(field)) {
        mappedRow[field] = aplicarConversao(mappedRow[field], fatorDim);
      }
    }
    if (config.entidade === "produtos" && mappedRow.pesoKg) {
      mappedRow.pesoKg = aplicarConversao(mappedRow.pesoKg, fatorPeso);
    }
    if (config.entidade === "veiculos" && mappedRow.capacidadeKg) {
      mappedRow.capacidadeKg = aplicarConversao(mappedRow.capacidadeKg, fatorPeso);
    }

    // 4. Validação
    let rowStatus: "valida" | "aviso" | "erro" = "valida";
    const problemas: string[] = [];

    // Verificação de vazios obrigatórios
    const obrigatorios = config.entidade === "clientes" ? ["nome"] : ["descricao", "comprimentoUtil", "larguraUtil", "alturaUtil"];
    for (const ob of obrigatorios) {
      if (!mappedRow[ob]) {
        problemas.push(`Campo obrigatório [${ob}] vazio`);
        rowStatus = "erro";
      }
    }

    // Validação numérica
    const numericos = config.entidade === "clientes" ? ["lat", "lng"] : ["comprimentoUtil", "larguraUtil", "alturaUtil"];
    for (const numF of numericos) {
      if (mappedRow[numF] !== undefined && mappedRow[numF] !== "") {
        const val = parseFloat(mappedRow[numF].replace(",", "."));
        if (isNaN(val)) {
          problemas.push(`Campo numérico [${numF}] inválido: "${mappedRow[numF]}"`);
          rowStatus = "erro";
        } else if (val <= 0 && obrigatorios.includes(numF)) {
          problemas.push(`Campo [${numF}] deve ser > 0`);
          rowStatus = "erro";
        }
      }
    }

    if (rowStatus !== "erro") {
      if (config.entidade === "clientes" && !mappedRow.codigoErp) {
        rowStatus = "aviso";
      }
      if (config.entidade === "produtos" && !mappedRow.sku) {
        rowStatus = "aviso";
      }
    }

    if (rowStatus === "valida") valids++;
    else if (rowStatus === "aviso") warnings++;
    else errorsCount++;

    if (rowStatus !== "erro") {
      processedRows.push(mappedRow);
    }
  }

  // 5. Executa inserção real no banco (apenas os registros válidos/avisos)
  let dbStatus = "Skipped (All rows error)";
  if (processedRows.length > 0) {
    let inserted = 0;
    let updated = 0;
    const dbErrors: string[] = [];

    try {
      if (config.entidade === "produtos") {
        const { products } = require("../lib/db/schema");
        for (const r of processedRows) {
          try {
            const valores = {
              empresaId,
              sku: r.sku || null,
              descricao: r.descricao,
              comprimentoUtil: parseFloat(r.comprimentoUtil).toString(),
              larguraUtil: parseFloat(r.larguraUtil).toString(),
              alturaUtil: parseFloat(r.alturaUtil).toString(),
              pesoKg: parseFloat(r.pesoKg ?? "0").toString(),
            };
            const [result] = await db
              .insert(products)
              .values(valores)
              .onConflictDoUpdate({
                target: r.sku
                  ? [products.sku, products.empresaId]
                  : [products.descricao, products.empresaId],
                set: {
                  descricao: sql`excluded.descricao`,
                  comprimentoUtil: sql`excluded.comprimento_util`,
                  larguraUtil: sql`excluded.largura_util`,
                  alturaUtil: sql`excluded.altura_util`,
                  pesoKg: sql`excluded.peso_kg`,
                },
              })
              .returning({ xmax: sql<string>`xmax::text` });

            if (result.xmax === "0") inserted++;
            else updated++;
          } catch (err: any) {
            dbErrors.push(err.message);
          }
        }
        dbStatus = `Inserted: ${inserted}, Updated: ${updated}, DB Errors: ${dbErrors.length}${dbErrors.length > 0 ? " (" + dbErrors[0] + ")" : ""}`;
      } else if (config.entidade === "clientes") {
        const { clientes } = require("../lib/db/schema");
        for (const r of processedRows) {
          try {
            if (r.codigoErp) {
              const [result] = await db
                .insert(clientes)
                .values({
                  empresaId,
                  nome: r.nome,
                  codigoErp: r.codigoErp,
                  endereco: r.endereco || null,
                  lat: r.lat ? parseFloat(r.lat).toString() : null,
                  lng: r.lng ? parseFloat(r.lng).toString() : null,
                })
                .onConflictDoUpdate({
                  target: [clientes.codigoErp, clientes.empresaId],
                  set: {
                    nome: sql`excluded.nome`,
                    endereco: sql`excluded.endereco`,
                    lat: sql`excluded.lat`,
                    lng: sql`excluded.lng`,
                  },
                })
                .returning({ xmax: sql<string>`xmax::text` });

              if (result.xmax === "0") inserted++;
              else updated++;
            } else {
              await db.insert(clientes).values({
                empresaId,
                nome: r.nome,
                codigoErp: null,
                endereco: r.endereco || null,
                lat: r.lat ? parseFloat(r.lat).toString() : null,
                lng: r.lng ? parseFloat(r.lng).toString() : null,
              });
              inserted++;
            }
          } catch (err: any) {
            dbErrors.push(err.message);
          }
        }
        dbStatus = `Inserted: ${inserted}, Updated: ${updated}, DB Errors: ${dbErrors.length}${dbErrors.length > 0 ? " (" + dbErrors[0] + ")" : ""}`;
      } else if (config.entidade === "veiculos") {
        const { vehicles } = require("../lib/db/schema");
        for (const r of processedRows) {
          try {
            const [result] = await db
              .insert(vehicles)
              .values({
                empresaId,
                descricao: r.descricao,
                comprimentoUtil: parseFloat(r.comprimentoUtil).toString(),
                larguraUtil: parseFloat(r.larguraUtil).toString(),
                alturaUtil: parseFloat(r.alturaUtil).toString(),
                capacidadeKg: r.capacidadeKg ? parseFloat(r.capacidadeKg).toString() : null,
              })
              .onConflictDoUpdate({
                target: [vehicles.descricao, vehicles.empresaId],
                set: {
                  comprimentoUtil: sql`excluded.comprimento_util`,
                  larguraUtil: sql`excluded.largura_util`,
                  alturaUtil: sql`excluded.altura_util`,
                  capacidadeKg: sql`excluded.capacidade_kg`,
                },
              })
              .returning({ xmax: sql<string>`xmax::text` });

            if (result.xmax === "0") inserted++;
            else updated++;
          } catch (err: any) {
            dbErrors.push(err.message);
          }
        }
        dbStatus = `Inserted: ${inserted}, Updated: ${updated}, DB Errors: ${dbErrors.length}${dbErrors.length > 0 ? " (" + dbErrors[0] + ")" : ""}`;
      }
    } catch (err: any) {
      dbStatus = `DB Upsert Failed: ${err.message}`;
    }
  }

  return {
    name: config.filename,
    entidade: config.entidade,
    status: "Success",
    total: rawRows.length,
    valids,
    warnings,
    errorsCount,
    dbStatus
  };
}

async function main() {
  console.log("🧪 Iniciando Execução em Lote de Roteiro de Testes...\n");

  // Buscar empresa "Átala Colchões"
  const empresas: any = await db.execute(sql`
    SELECT id, nome_fantasia 
    FROM empresas 
    WHERE nome_fantasia ILIKE '%atala%'
    LIMIT 1
  `);

  if (!empresas || empresas.length === 0) {
    console.error("❌ Erro: Empresa 'Átala Colchões' não encontrada no banco.");
    process.exit(1);
  }

  const empresaId = empresas[0].id;
  const empresaNome = empresas[0].nome_fantasia;
  console.log(`🏢 Empresa ativa para testes: ${empresaNome} (ID: ${empresaId})\n`);

  const results: any[] = [];
  for (const config of CONFIGS) {
    console.log(`🏃 Executando teste para o arquivo: ${config.filename}...`);
    const res = await runTest(config, empresaId);
    results.push(res);
  }

  console.log("\n🎉 TODOS OS TESTES CONCLUÍDOS!\n");
  console.log("| Arquivo de Teste | Entidade | Total Linhas | Válidas (OK) | Avisos | Erros | Resultado DB |");
  console.log("|---|---|---|---|---|---|---|");
  results.forEach(r => {
    console.log(`| ${r.name} | ${r.entidade} | ${r.total} | ${r.valids} | ${r.warnings} | ${r.errorsCount} | ${r.dbStatus} |`);
  });

  process.exit(0);
}

main().catch(err => {
  console.error("❌ Falha na execução global:", err);
  process.exit(1);
});
