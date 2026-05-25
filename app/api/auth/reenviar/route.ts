import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresas, emailVerificacoes } from "@/lib/db/schema";
import { sendVerificationEmail } from "@/lib/auth/email";
import { and, eq, isNull, lt } from "drizzle-orm";
import { z } from "zod";

const reenviarSchema = z.object({
  empresaId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = reenviarSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const { empresaId } = parsed.data;

    const [empresa] = await db
      .select({ id: empresas.id, email: empresas.email, nomeFantasia: empresas.nomeFantasia, emailVerificado: empresas.emailVerificado })
      .from(empresas)
      .where(eq(empresas.id, empresaId))
      .limit(1);

    if (!empresa) {
      return NextResponse.json({ error: "Empresa não encontrada." }, { status: 404 });
    }

    if (empresa.emailVerificado) {
      return NextResponse.json({ error: "E-mail já verificado." }, { status: 409 });
    }

    // Invalida códigos anteriores não usados
    await db
      .update(emailVerificacoes)
      .set({ usadoEm: new Date() })
      .where(
        and(
          eq(emailVerificacoes.empresaId, empresaId),
          isNull(emailVerificacoes.usadoEm)
        )
      );

    // Gera novo código
    const codigo = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.insert(emailVerificacoes).values({
      empresaId,
      codigo,
      expiresAt,
    });

    await sendVerificationEmail(empresa.email, empresa.nomeFantasia, codigo);

    return NextResponse.json({ success: true, message: "Novo código enviado." });
  } catch (error) {
    console.error("Erro ao reenviar código:", error);
    return NextResponse.json({ error: "Erro interno do servidor." }, { status: 500 });
  }
}
