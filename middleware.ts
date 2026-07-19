import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "changeme-please-set-a-real-secret-in-env"
);

// Rotas que NÃO precisam de autenticação
const PUBLIC_PATHS = ["/login", "/cadastro", "/verificar-email", "/api/auth", "/api/images"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Permite rotas públicas e assets estáticos
  const isPublic =
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon");

  if (isPublic) return NextResponse.next();

  const token = request.cookies.get("3d-loading-session")?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    await jwtVerify(token, JWT_SECRET);
    return NextResponse.next();
  } catch {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("3d-loading-session");
    return response;
  }
}

export const config = {
  // Aplica o middleware em todas as rotas exceto API routes de integração externa
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
