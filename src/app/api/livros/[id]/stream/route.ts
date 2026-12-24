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

// GET /api/livros/[id]/stream -> envia stream inline do PDF para o leitor online
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const clientInfo = extractClientInfo(req);
    const bookId = params.id;
    const url = new URL(req.url);
    const signedToken = url.searchParams.get("token");

    // 1. Verificação Anti-Hotlinking (permite requisições legítimas do leitor/browser)
    if (!isAllowedReferer(req)) {
      return NextResponse.json(
        { erro: "Acesso externo não autorizado (Hotlinking proibido)" },
        { status: 403 }
      );
    }

    const livro = await prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!livro) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    const isFree = Number(livro.price) === 0;
    let isAuthorized = isFree;
    let tokenUserId: string | null = null;
    let authUser: { id?: string; email?: string; name?: string; role?: string } = {};

    // 2. Validação por Token Assinado Temporário
    if (signedToken) {
      try {
        const payload = await verifyBookAccessToken(signedToken);
        if (payload.bookId === bookId) {
          tokenUserId = payload.userId;
          if (payload.userId === "guest" && isFree) {
            isAuthorized = true;
          }
        }
      } catch {
        // Se o token falhar, continua para tentar validação por sessão
      }
    }

    // 3. Validação por Sessão Autenticada (Garante acesso ao comprador mesmo sem token)
    if (!isAuthorized) {
      const session = await getServerSession(authOptions);

      if (isFree && session?.user) {
        authUser = {
          id: (session.user as any).id,
          email: (session.user as any).email,
          name: (session.user as any).name,
          role: (session.user as any).role,
        };
      } else if (session?.user) {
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
      return NextResponse.json(
        { erro: "Você precisa adquirir este livro para lê-lo na íntegra" },
        { status: 403 }
      );
    }

    if (!bookFileExists(livro.fileUrl)) {
      return NextResponse.json({ erro: "Arquivo do livro não encontrado no servidor" }, { status: 404 });
    }

    // Grava log de início de leitura online (apenas se for requisição inicial)
    const rangeHeader = req.headers.get("range");
    if (!rangeHeader || rangeHeader.startsWith("bytes=0-")) {
      logAudit({
        timestamp: new Date().toISOString(),
        action: "BOOK_READ_START",
        userId: authUser.id,
        userEmail: authUser.email,
        userName: authUser.name,
        role: (authUser.role as any) || (isFree ? "VISITANTE" : "USER"),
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
    }

    const contentType = livro.format === "PDF" ? "application/pdf" : "application/epub+zip";
    const contentDisposition = `inline; filename="${encodeURIComponent(livro.title)}.${livro.format.toLowerCase()}"`;

    // Blob público legado e Blob privado novo são sempre servidos por esta rota autorizada.
    if (isRemoteUrl(livro.fileUrl)) {
      const stored = await getStoredBookResponse(livro.fileUrl, rangeHeader);
      const responseHeaders = new Headers({
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      });
      for (const header of ['content-length', 'content-range']) {
        const value = stored.headers.get(header);
        if (value) responseHeaders.set(header, value);
      }
      return new Response(stored.body, { status: stored.status, headers: responseHeaders });
    }
    // Ficheiro local (desenvolvimento)
    const filePath = getBookFilePath(livro.fileUrl);
    const fileBuffer = fs.readFileSync(filePath);
    const fileStat = fs.statSync(filePath);

    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": fileStat.size.toString(),
        "Accept-Ranges": "bytes",
        "Content-Disposition": contentDisposition,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    console.error("Erro ao servir stream do livro:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar o arquivo do livro") },
      { status: 500 }
    );
  }
}
