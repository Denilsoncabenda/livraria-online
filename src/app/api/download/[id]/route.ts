import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookFileExists, getBookFilePath, isRemoteUrl } from "@/lib/storage";
import { verifyBookAccessToken } from "@/lib/signed-url";
import { isAllowedReferer, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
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
    let authUser: { id?: string; email?: string; name?: string; role?: string } = {};

    // 2. Token Assinado
    if (signedToken) {
      try {
        const payload = await verifyBookAccessToken(signedToken);
        if (payload.bookId === bookId) {
          isAuthorized = true;
          authUser.id = payload.userId;
        }
      } catch {
        // Continua para sessão
      }
    }

    // 3. Sessão Autenticada
    if (!isAuthorized) {
      const session = await getServerSession(authOptions);
      if (!session?.user) {
        return NextResponse.json({ erro: "Não autenticado. Faça login para baixar." }, { status: 401 });
      }

      const userId = (session.user as any).id;
      const userRole = (session.user as any).role;
      authUser = {
        id: userId,
        email: (session.user as any).email,
        name: (session.user as any).name,
        role: userRole,
      };

      if (userRole === "ADMIN" || isFree) {
        isAuthorized = true;
      } else {
        const acesso = await prisma.userBook.findUnique({
          where: {
            userId_bookId: { userId, bookId: livro.id },
          },
        });

        if (acesso?.purchased) {
          isAuthorized = true;
        }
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

    // Vercel Blob: redirecionar para URL pública com headers de download
    if (isRemoteUrl(livro.fileUrl)) {
      const blobResponse = await fetch(livro.fileUrl);
      if (!blobResponse.ok) {
        return NextResponse.json({ erro: "Arquivo não encontrado no servidor" }, { status: 404 });
      }

      const blobBuffer = await blobResponse.arrayBuffer();
      return new Response(blobBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": blobBuffer.byteLength.toString(),
          "Content-Disposition": contentDisposition,
          "Cache-Control": "private, no-cache, no-store, must-revalidate",
          "X-Content-Type-Options": "nosniff",
        },
      });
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
