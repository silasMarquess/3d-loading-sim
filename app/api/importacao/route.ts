import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { importacoes } from "@/lib/db/schema";
import { upsertClientsBatch } from "@/lib/actions/clients";
import { upsertProductsBatch } from "@/lib/actions/products";
import { upsertVehiclesBatch } from "@/lib/actions/vehicles";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  // linhas = array de LinhaValidada.dados (já com mapeamento e extração aplicados pelo frontend)
  // mapeamento = mantido para log; entidade = tipo da entidade
  const { entidade, linhas } = await req.json();

  if (!entidade || !linhas) {
    return NextResponse.json({ error: "Dados incompletos" }, { status: 400 });
  }

  // linhas já chegam com as chaves do sistema (mapeamento aplicado + extração de dims no frontend)
  const rowsMapped: Record<string, string>[] = linhas;

  // Cria o log de importação
  const [logImportacao] = await db
    .insert(importacoes)
    .values({
      empresaId: session.empresaId,
      status: "running",
      totalRegistros: rowsMapped.length,
    })
    .returning();

  let resultado: { inserted: number; updated: number; errors: { row: number; message: string }[] };

  try {
    if (entidade === "clientes") {
      const rows = rowsMapped.map((r: Record<string, string>) => ({
        nome: r.nome ?? "",
        codigoErp: r.codigoErp || undefined,
        endereco: r.endereco || undefined,
        lat: r.lat ? parseFloat(r.lat) : undefined,
        lng: r.lng ? parseFloat(r.lng) : undefined,
      }));
      resultado = await upsertClientsBatch(rows);
    } else if (entidade === "produtos") {
      const rowErrors: { row: number; message: string }[] = [];
      const rowsValidas: { descricao: string; sku?: string; comprimentoUtil: number; larguraUtil: number; alturaUtil: number; pesoKg: number }[] = [];

      rowsMapped.forEach((r: Record<string, string>, i: number) => {
        const comp  = parseFloat((r.comprimentoUtil ?? "0").replace(",", "."));
        const larg  = parseFloat((r.larguraUtil    ?? "0").replace(",", "."));
        const alt   = parseFloat((r.alturaUtil     ?? "0").replace(",", "."));
        const peso  = parseFloat((r.pesoKg         ?? "0").replace(",", "."));

        if (comp <= 0 || larg <= 0 || alt <= 0 || peso <= 0 || !r.descricao) {
          rowErrors.push({
            row: i + 2,
            message: `Linha ${i + 2}: dimensões ou peso inválidos (comp=${comp}, larg=${larg}, alt=${alt}, peso=${peso})`,
          });
        } else {
          rowsValidas.push({ descricao: r.descricao, sku: r.sku || undefined, comprimentoUtil: comp, larguraUtil: larg, alturaUtil: alt, pesoKg: peso });
        }
      });

      if (rowsValidas.length === 0) {
        // nenhuma linha válida — retorna erro sem inserir nada
        await db.update(importacoes).set({ status: "error", finalizadoEm: new Date() }).where(eq(importacoes.id, logImportacao.id));
        return NextResponse.json({ success: false, inserted: 0, updated: 0, errors: rowErrors, total: rowsMapped.length });
      }

      const parcial = await upsertProductsBatch(rowsValidas);
      resultado = { inserted: parcial.inserted, updated: parcial.updated, errors: [...rowErrors, ...parcial.errors] };
    } else if (entidade === "veiculos") {
      const rowErrors: { row: number; message: string }[] = [];
      const rowsValidas: { descricao: string; comprimentoUtil: number; larguraUtil: number; alturaUtil: number; capacidadeKg?: number }[] = [];

      rowsMapped.forEach((r: Record<string, string>, i: number) => {
        const comp = parseFloat((r.comprimentoUtil ?? "0").replace(",", "."));
        const larg = parseFloat((r.larguraUtil    ?? "0").replace(",", "."));
        const alt  = parseFloat((r.alturaUtil     ?? "0").replace(",", "."));

        if (comp <= 0 || larg <= 0 || alt <= 0 || !r.descricao) {
          rowErrors.push({ row: i + 2, message: `Linha ${i + 2}: dimensões inválidas (${comp}×${larg}×${alt})` });
        } else {
          rowsValidas.push({ descricao: r.descricao, comprimentoUtil: comp, larguraUtil: larg, alturaUtil: alt, capacidadeKg: r.capacidadeKg ? parseFloat(r.capacidadeKg) : undefined });
        }
      });

      const parcial = await upsertVehiclesBatch(rowsValidas);
      resultado = { inserted: parcial.inserted, updated: parcial.updated, errors: [...rowErrors, ...parcial.errors] };
    } else {
      return NextResponse.json({ error: "Entidade inválida" }, { status: 400 });
    }

    await db
      .update(importacoes)
      .set({
        status: resultado.errors.length === rowsMapped.length ? "error" : "success",
        totalRegistros: resultado.inserted + resultado.updated,
        erros: resultado.errors.length > 0 ? resultado.errors : null,
        finalizadoEm: new Date(),
      })
      .where(eq(importacoes.id, logImportacao.id));

    return NextResponse.json({
      success: true,
      inserted: resultado.inserted,
      updated: resultado.updated,
      errors: resultado.errors,
      total: rowsMapped.length,
    });
  } catch (err) {
    const { eq } = await import("drizzle-orm");
    await db
      .update(importacoes)
      .set({ status: "error", finalizadoEm: new Date() })
      .where(eq(importacoes.id, logImportacao.id));

    return NextResponse.json({ error: "Erro interno na importação" }, { status: 500 });
  }
}
