import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { empresas, emailVerificacoes } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { sendVerificationEmail } from "@/lib/auth/email";
import { eq } from "drizzle-orm";
import { z } from "zod";

const cadastroSchema = z.object({
  nomeFantasia: z.string().min(2),
  razaoSocial: z.string().min(2),
  cnpj: z.string().min(14).max(18),
  setor: z.enum([
    "moveis",
    "colchoes",
    "eletronicos",
    "alimentos",
    "farmaceutico",
    "textil",
    "outros",
  ]),
  rua: z.string().optional(),
  numero: z.string().optional(),
  cep: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().max(2).optional(),
  email: z.string().email(),
  senha: z.string().min(8),
});

function gerarCodigo6Digitos(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function limparCnpj(cnpj: string): string {
  return cnpj.replace(/\D/g, "");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = cadastroSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const cnpjLimpo = limparCnpj(data.cnpj);

    // Verifica CNPJ duplicado
    const cnpjExistente = await db
      .select({ id: empresas.id })
      .from(empresas)
      .where(eq(empresas.cnpj, cnpjLimpo))
      .limit(1);

    if (cnpjExistente.length > 0) {
      return NextResponse.json(
        { error: "CNPJ já cadastrado no sistema." },
        { status: 409 }
      );
    }

    // Verifica e-mail duplicado
    const emailExistente = await db
      .select({ id: empresas.id })
      .from(empresas)
      .where(eq(empresas.email, data.email.toLowerCase()))
      .limit(1);

    if (emailExistente.length > 0) {
      return NextResponse.json(
        { error: "E-mail já cadastrado. Tente fazer login." },
        { status: 409 }
      );
    }

    const senhaHash = await hashPassword(data.senha);

    // Insere a empresa com status pendente
    const [novaEmpresa] = await db
      .insert(empresas)
      .values({
        nomeFantasia: data.nomeFantasia,
        razaoSocial: data.razaoSocial,
        cnpj: cnpjLimpo,
        setor: data.setor,
        email: data.email.toLowerCase(),
        senhaHash,
        rua: data.rua,
        numero: data.numero,
        cep: data.cep ? data.cep.replace(/\D/g, "") : undefined,
        cidade: data.cidade,
        estado: data.estado?.toUpperCase(),
        status: "pendente",
        emailVerificado: false,
      })
      .returning({ id: empresas.id });

    // Gera código de verificação com validade de 15 minutos
    const codigo = gerarCodigo6Digitos();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.insert(emailVerificacoes).values({
      empresaId: novaEmpresa.id,
      codigo,
      expiresAt,
    });

    // Envia o e-mail (não bloqueia resposta se falhar)
    try {
      await sendVerificationEmail(data.email, data.nomeFantasia, codigo);
    } catch (emailError) {
      console.error("Erro ao enviar e-mail de verificação:", emailError);
    }

    return NextResponse.json(
      { empresaId: novaEmpresa.id, message: "Empresa cadastrada. Verifique seu e-mail." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erro no cadastro:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor." },
      { status: 500 }
    );
  }
}
