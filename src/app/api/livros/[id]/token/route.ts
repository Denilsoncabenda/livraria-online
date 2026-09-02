import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateBookAccessToken } from "@/lib/signed-url";
import { validateOrigin } from "@/lib/security";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/livros/[id]/token -> Gera uma URL assinada com expiração de 1 hora para visualização do livro
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 1. Anti-CSRF / Origin Check
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    // 2. Rate Limit (30 tokens por 5 minutos por IP)
    const clientIp = getClientIp(req);
    const rl = rateLimit(`book-token:${clientIp}`, {
      max: 30,
      windowMs: 5 * 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: "Muitas solicitações. Aguarde antes de tentar novamente." },
        { status: 429 }
      );
    }

    const session = await getServerSession(authOptions);
    const bookId = params.id;

    const book = await prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true, price: true },
    });

    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    const isFree = Number(book.price) === 0;

    // Se o livro for gratuito e o usuário não estiver logado, permite token público temporário
    if (isFree && !session?.user) {
      const publicToken = await generateBookAccessToken(bookId, "guest", 60 * 60);
      return NextResponse.json({ token: publicToken, expiresInSeconds: 3600 });
    }

    if (!session?.user) {
      return NextResponse.json({ erro: "Autenticação necessária" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;

    // Se não for admin e livro for pago, verifica se comprou
    if (userRole !== "ADMIN" && !isFree) {
      const userBook = await prisma.userBook.findUnique({
        where: {
          userId_bookId: { userId, bookId },
        },
      });

      if (!userBook?.purchased) {
        return NextResponse.json(
          { erro: "Você não possui permissão para ler este livro. Adquira-o primeiro." },
          { status: 403 }
        );
      }
    }

    // Gera token assinado com 1 hora de validade
    const token = await generateBookAccessToken(bookId, userId, 60 * 60);

    return NextResponse.json({
      token,
      expiresInSeconds: 3600,
    });
  } catch (error: any) {
    console.error("Erro ao gerar token do livro:", error);
    return NextResponse.json({ erro: "Erro ao gerar permissão de leitura" }, { status: 500 });
  }
}
