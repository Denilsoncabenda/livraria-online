import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { canReadBook, hasUserBookPurchase } from "@/lib/book-entitlement";

export const dynamic = "force-dynamic";

const progressoSchema = z.object({
  bookId: z.string().cuid("ID do livro inválido"),
  page: z.number().int("Número de página deve ser inteiro").min(1, "Página mínima é 1").max(50000, "Número de página inválido"),
});

// POST /api/biblioteca/progresso -> atualiza a última página lida
export async function POST(req: NextRequest) {
  try {
    // 1. Anti-CSRF
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const result = progressoSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ erro: result.error.errors[0].message }, { status: 400 });
    }

    const { bookId, page } = result.data;
    const userId = (session.user as any).id;

    // Verifica que o livro existe antes de actualizar o progresso
    const book = await prisma.book.findUnique({ where: { id: bookId }, select: { id: true, pages: true, price: true } });
    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    // Valida que a página não ultrapassa o total de páginas do livro
    if (book.pages && page > book.pages) {
      return NextResponse.json({ erro: "Número de página excede o total do livro" }, { status: 400 });
    }

    const userRole = (session.user as any).role;
    const isFree = Number(book.price ?? 0) === 0;
    const hasPurchase = userRole !== "ADMIN" && !isFree
      ? await hasUserBookPurchase(userId, bookId)
      : false;
    if (!canReadBook({ isFree, isAdmin: userRole === "ADMIN", hasPurchase })) {
      return NextResponse.json({ erro: "NÃ£o tem acesso a este livro." }, { status: 403 });
    }

    const userBook = await prisma.userBook.upsert({
      where: {
        userId_bookId: {
          userId,
          bookId,
        },
      },
      update: {
        lastPageRead: page,
      },
      create: {
        userId,
        bookId,
        saved: true,
        lastPageRead: page,
      },
    });

    return NextResponse.json({
      message: "Progresso salvo com sucesso",
      userBook,
    });
  } catch (error: any) {
    console.error("Erro ao salvar progresso:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao salvar progresso de leitura") },
      { status: 500 }
    );
  }
}
