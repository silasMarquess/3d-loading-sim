import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { reprocessPedidosComErro } from "@/lib/sync/orderSync";

export async function POST() {
  const session = await getSession();
  if (!session || !session.empresaId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  try {
    const result = await reprocessPedidosComErro(session.empresaId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
