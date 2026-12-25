import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  bookFileExists,
  getBookFilePath,
  getStoredBookResponse,
  isPrivateBookBlobUrl,
  isRemoteUrl,
} from "@/lib/storage";
import { verifyBookAccessToken } from "@/lib/signed-url";
import { isAllowedReferer, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import {
  authorizeBookRead,
  isBookAccessTokenBoundToUser,
} from "@/lib/book-entitlement";
import fs from "fs";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

// GET /api/livros/[id]/stream -> envia stream inline do PDF para o leitor online
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const clientInfo = extractClientInfo(req);
    const bookId = params.id;
    const url = new URL(req.url);
    const signedToken = url.searchParams.get("token");

    // 1. Verificação Anti-Hotlinking (permite requisições legítimas do leitor/browser)
    if (!isAllowedReferer(req)) {
      return jsonNoStore(
        { erro: "Acesso externo não autorizado (Hotlinking proibido)" },
        403,
      );
    }

    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as any;
    if (!sessionUser?.id) {
      return jsonNoStore({ erro: "Autenticação necessária" }, 401);
    }

    if (signedToken) {
      let payload;
      try {
        payload = await verifyBookAccessToken(signedToken);
      } catch {
        return jsonNoStore({ erro: "Token de leitura inválido ou expirado" }, 401);
      }
      if (!isBookAccessTokenBoundToUser(payload, bookId, String(sessionUser.id))) {
        return jsonNoStore({ erro: "Token de leitura não corresponde à sessão" }, 403);
      }
    }

    const livro = await prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!livro) {
      return jsonNoStore({ erro: "Livro não encontrado" }, 404);
    }

    const access = await authorizeBookRead(sessionUser, livro);
    if (!access.authorized) {
      return jsonNoStore(
        { erro: "Você não possui permissão para ler este livro" },
        access.status,
      );
    }

    const authUser = {
      id: sessionUser.id,
      email: sessionUser.email,
      name: sessionUser.name,
      role: sessionUser.role,
    };
    const isFree = Number(livro.price) === 0;

    if (!bookFileExists(livro.fileUrl)) {
      return jsonNoStore({ erro: "Arquivo do livro não encontrado no servidor" }, 404);
    }
    if (isRemoteUrl(livro.fileUrl) && !isPrivateBookBlobUrl(livro.fileUrl)) {
      return jsonNoStore({ erro: "Arquivo indisponível: o armazenamento do livro não é privado" }, 404);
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

    // Só ficheiros Blob privados podem ser servidos pelo servidor.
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
    return jsonNoStore(
      { erro: getSafeErrorMessage(error, "Erro ao carregar o arquivo do livro") },
      500,
    );
  }
}
