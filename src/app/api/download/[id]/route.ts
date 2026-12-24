import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookFileExists, getBookFilePath, getStoredBookResponse, isRemoteUrl } from "@/lib/storage";
import { verifyBookAccessToken } from "@/lib/signed-url";
import { isAllowedReferer, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { canReadBook, hasUserBookPurchase } from "@/lib/book-entitlement";
import fs from "fs";

export const dynamic = "force-dynamic";

// GET /api/download/[id] -> baixa o arquivo do livro, se o usuário tiver acesso
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const clientInfo = extractClientInfo(req);
    const bookId = params.id;
    const url = new URL(req.url);
    const signedToken = url.searchParams.get("token");

    // 1. Verificação Anti-Hotlinking
    if (!isAllowedReferer(req)) {
      return NextResponse.json(
        { erro: "Acesso externo não autorizado" },
        { status: 403 }
      );
    }

    const livro = await prisma.book.findUnique({ where: { id: bookId } });
    if (!livro) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    const isFree = Number(livro.price) === 0;
    let isAuthorized = false;
    let tokenUserId: string | null = null;
    let authUser: { id?: string; email?: string; name?: string; role?: string } = {};

    // 2. Token Assinado
    if (signedToken) {
      try {
        const payload = await verifyBookAccessToken(signedToken);
        if (payload.bookId === bookId) {
          tokenUserId = payload.userId;
          authUser.id = payload.userId;
          if (payload.userId === "guest" && isFree) {
            isAuthorized = true;
          }
        }
      } catch {
        // Continua para sessão
      }
    }

    // 3. Sessão Autenticada
    if (!isAuthorized) {
      const session = await getServerSession(authOptions);
      if (!session?.user && (!tokenUserId || tokenUserId === "guest")) {
        return NextResponse.json({ erro: "Não autenticado. Faça login para baixar." }, { status: 401 });
      }

      if (session?.user) {
        const userId = (session.user as any).id;
        const userRole = (session.user as any).role;
        authUser = {
          id: userId,
          email: (session.user as any).email,
          name: (session.user as any).name,
          role: userRole,
        };

        const hasPurchase = userRole !== "ADMIN" && !isFree
          ? await hasUserBookPurchase(userId, livro.id)
          : false;
        isAuthorized = canReadBook({ isFree, isAdmin: userRole === "ADMIN", hasPurchase });
      }
    }

    if (!isAuthorized && tokenUserId && tokenUserId !== "guest") {
      const tokenUser = await prisma.user.findUnique({
        where: { id: tokenUserId },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
      if (tokenUser?.isActive) {
        authUser = tokenUser;
        const hasPurchase = tokenUser.role !== "ADMIN" && !isFree
          ? await hasUserBookPurchase(tokenUser.id, livro.id)
          : false;
        isAuthorized = canReadBook({ isFree, isAdmin: tokenUser.role === "ADMIN", hasPurchase });
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ erro: "Você precisa comprar este livro para poder baixá-lo" }, { status: 403 });
    }

    if (!bookFileExists(livro.fileUrl)) {
      return NextResponse.json({ erro: "Arquivo não encontrado no servidor" }, { status: 404 });
    }

    // Registo de auditoria de download
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_DOWNLOAD",
      userId: authUser.id,
      userEmail: authUser.email,
      userName: authUser.name,
      role: (authUser.role as any) || "USER",
      targetId: livro.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: {
        bookTitle: livro.title,
        format: livro.format,
      },
    });

    const sanitizedTitle = livro.title.replace(/[^a-zA-Z0-9_-]/g, "_");
    const contentType = livro.format === "PDF" ? "application/pdf" : "application/epub+zip";
    const contentDisposition = `attachment; filename="${sanitizedTitle}.${livro.format.toLowerCase()}"`;

    // Blob público legado e Blob privado novo são sempre enviados por esta rota autorizada.
    if (isRemoteUrl(livro.fileUrl)) {
      const stored = await getStoredBookResponse(livro.fileUrl);
      const responseHeaders = new Headers({
        'Content-Type': contentType,
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      });
      const contentLength = stored.headers.get('content-length');
      if (contentLength) responseHeaders.set('content-length', contentLength);
      return new Response(stored.body, { status: 200, headers: responseHeaders });
    }
    // Ficheiro local (desenvolvimento)
    const filePath = getBookFilePath(livro.fileUrl);
    const buffer = fs.readFileSync(filePath);

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": buffer.length.toString(),
        "Content-Disposition": contentDisposition,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    console.error("Erro no download do livro:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao baixar arquivo do livro") },
      { status: 500 }
    );
  }
}
