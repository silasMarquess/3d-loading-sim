import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresas, emailVerificacoes } from "@/lib/db/schema";
import { createSession } from "@/lib/auth/session";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

const verificarSchema = z.object({
  empresaId: z.string().uuid(),
  codigo: z.string().length(6),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verificarSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const { empresaId, codigo } = parsed.data;

    // Busca o código válido (não expirado e não usado)
    const [verificacao] = await db
      .select()
      .from(emailVerificacoes)
      .where(
        and(
          eq(emailVerificacoes.empresaId, empresaId),
          eq(emailVerificacoes.codigo, codigo),
          gt(emailVerificacoes.expiresAt, new Date()),
          isNull(emailVerificacoes.usadoEm)
        )
      )
      .limit(1);

    if (!verificacao) {
      return NextResponse.json(
        { error: "Código inválido ou expirado. Solicite um novo código." },
        { status: 400 }
      );
    }

    // Marca o código como usado
    await db
      .update(emailVerificacoes)
      .set({ usadoEm: new Date() })
      .where(eq(emailVerificacoes.id, verificacao.id));

    // Ativa a empresa
    const [empresa] = await db
      .update(empresas)
      .set({ emailVerificado: true, status: "ativo" })
      .where(eq(empresas.id, empresaId))
      .returning({
        id: empresas.id,
        email: empresas.email,
        nomeFantasia: empresas.nomeFantasia,
      });

    // Cria a sessão JWT
    await createSession({
      empresaId: empresa.id,
      email: empresa.email,
      nomeFantasia: empresa.nomeFantasia,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro na verificação:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 }
    );
  }
}
