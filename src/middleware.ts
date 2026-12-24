import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { parseInstallationMode } from "@/lib/installation-mode";

export async function middleware(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname } = req.nextUrl;
  const installationMode = parseInstallationMode(process.env.INSTALLATION_MODE);
  const isActiveAccount = installationMode === "auto" && token?.isActive !== false;
  const role = isActiveAccount ? (token?.role as string | undefined) : undefined;
  const isAuthenticated = Boolean(token) && isActiveAccount;
  const isAdmin = role === "ADMIN";
  const isReader = role === "USER";

  // ── 1. Se o usuário for ADMIN ──
  // O admin tem seu ecossistema exclusivo em /admin/*
  // Ele NUNCA deve acessar páginas de leitores normais
  if (isAdmin) {
    // Páginas de auth
    if (
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/admin/login" ||
      pathname === "/admin/register"
    ) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }

    // Home / Vitrine pública -> vai para o painel de gestão
    if (pathname === "/") {
      return NextResponse.redirect(new URL("/admin", req.url));
    }

    // Catálogo de leitores -> redireciona para o Catálogo do Admin
    if (pathname === "/catalogo") {
      return NextResponse.redirect(new URL("/admin/catalogo", req.url));
    }

    // Biblioteca de leitores -> redireciona para a Biblioteca do Admin
    if (pathname === "/biblioteca") {
      return NextResponse.redirect(new URL("/admin/biblioteca", req.url));
    }

    // Detalhes de livro de leitores (/livro/:id) -> redireciona para /admin/livro/:id
    if (pathname.startsWith("/livro/")) {
      const bookId = pathname.replace("/livro/", "");
      return NextResponse.redirect(new URL(`/admin/livro/${bookId}`, req.url));
    }

    // Leitor digital de leitores (/ler/:id) -> redireciona para /admin/ler/:id
    if (pathname.startsWith("/ler/")) {
      const bookId = pathname.replace("/ler/", "");
      return NextResponse.redirect(new URL(`/admin/ler/${bookId}`, req.url));
    }
  }

  // ── 2. Se o usuário for LEITOR COMUM (USER) ──
  // O leitor NUNCA deve acessar nenhuma página do painel administrativo
  if (isReader) {
    // Tentativa de acessar qualquer rota administrativa
    if (pathname.startsWith("/admin")) {
      // Se tentou acessar /admin/livro/:id -> manda para /livro/:id
      if (pathname.startsWith("/admin/livro/")) {
        const bookId = pathname.replace("/admin/livro/", "");
        return NextResponse.redirect(new URL(`/livro/${bookId}`, req.url));
      }
      // Se tentou acessar /admin/ler/:id -> manda para /ler/:id
      if (pathname.startsWith("/admin/ler/")) {
        const bookId = pathname.replace("/admin/ler/", "");
        return NextResponse.redirect(new URL(`/ler/${bookId}`, req.url));
      }
      // Outras rotas do admin -> manda para a biblioteca do leitor
      return NextResponse.redirect(new URL("/biblioteca", req.url));
    }

    // Se já estiver logado e tentar abrir /login ou /register
    if (pathname === "/login" || pathname === "/register") {
      return NextResponse.redirect(new URL("/biblioteca", req.url));
    }
  }

  // ── 3. Se o visitante for NÃO LOGADO (GUEST) ──
  if (!isAuthenticated) {
    // Tentativa de acessar rotas protegidas do admin (exceto páginas de login/register admin)
    if (
      pathname.startsWith("/admin") &&
      pathname !== "/admin/login" &&
      pathname !== "/admin/register"
    ) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Tentativa de acessar biblioteca pessoal sem estar logado
    if (pathname === "/biblioteca") {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("callbackUrl", "/biblioteca");
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Intercepta todas as rotas de páginas, exceto:
     * - api routes (/api/*)
     * - arquivos estáticos (_next/static, _next/image, favicon.ico, images/*, uploads/*)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|images|uploads).*)",
  ],
};
