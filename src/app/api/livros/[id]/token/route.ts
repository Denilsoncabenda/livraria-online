import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateBookAccessToken } from "@/lib/signed-url";
import { validateOrigin } from "@/lib/security";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { authorizeBookRead } from "@/lib/book-entitlement";

export const dynamic = "force-dynamic";

const TOKEN_EXPIRY_SECONDS = 15 * 60;
const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

// POST /api/livros/[id]/token -> emite token curto, limitado à sessão autenticada
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 1. Anti-CSRF / Origin Check
    if (!validateOrigin(req)) {
      return jsonNoStore({ erro: "Origem da requisição não permitida" }, 403);
    }

    // 2. Rate Limit (30 tokens por 5 minutos por IP)
    const clientIp = getClientIp(req);
    const rl = rateLimit(`book-token:${clientIp}`, {
      max: 30,
      windowMs: 5 * 60 * 1000,
    });
    if (!rl.success) {
      return jsonNoStore(
        { erro: "Muitas solicitações. Aguarde antes de tentar novamente." },
        429,
      );
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || !(session.user as any).id) {
      return jsonNoStore({ erro: "Autenticação necessária" }, 401);
    }

    const bookId = params.id;

    const book = await prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true, price: true },
    });

    if (!book) {
      return jsonNoStore({ erro: "Livro não encontrado" }, 404);
    }

    const access = await authorizeBookRead(session.user as any, book);
    if (!access.authorized) {
      return jsonNoStore(
        { erro: "Você não possui permissão para ler este livro. Adquira-o primeiro." },
        access.status,
      );
    }

    const token = await generateBookAccessToken(
      bookId,
      String((session.user as any).id),
      TOKEN_EXPIRY_SECONDS,
    );

    return jsonNoStore({ token, expiresInSeconds: TOKEN_EXPIRY_SECONDS });
  } catch (error: any) {
    console.error("Erro ao gerar token do livro:", error);
    return jsonNoStore({ erro: "Erro ao gerar permissão de leitura" }, 500);
  }
}
