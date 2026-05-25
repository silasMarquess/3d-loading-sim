import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresas } from "@/lib/db/schema";
import { comparePassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { eq } from "drizzle-orm";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email(),
  senha: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const { email, senha } = parsed.data;

    const [empresa] = await db
      .select()
      .from(empresas)
      .where(eq(empresas.email, email.toLowerCase()))
      .limit(1);

    if (!empresa) {
      // Mensagem genérica para não revelar se o e-mail existe
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    const senhaCorreta = await comparePassword(senha, empresa.senhaHash);
    if (!senhaCorreta) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    if (!empresa.emailVerificado) {
      return NextResponse.json(
        {
          error: "E-mail não verificado.",
          empresaId: empresa.id,
          requiresVerification: true,
        },
        { status: 403 }
      );
    }

    if (empresa.status !== "ativo") {
      return NextResponse.json(
        { error: "Conta suspensa. Entre em contato com o suporte." },
        { status: 403 }
      );
    }

    await createSession({
      empresaId: empresa.id,
      email: empresa.email,
      nomeFantasia: empresa.nomeFantasia,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro no login:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 }
    );
  }
}
