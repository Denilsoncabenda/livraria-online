import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { applyUserBookPurchaseHistory } from "@/lib/book-entitlement";
import { publicBookSelect } from "@/lib/book-catalog";

export const dynamic = "force-dynamic";

const bibliotecaActionSchema = z.object({
  bookId: z.string().cuid("ID do livro inválido"),
  action: z.enum(["save", "remove"]).optional(),
});

// GET /api/biblioteca -> lista os livros salvos/comprados pelo usuário logado
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const userBookRecords = await prisma.userBook.findMany({
      where: {
        userId,
        OR: [{ saved: true }, { purchased: true }],
      },
      include: {
        book: { select: publicBookSelect },
      },
      orderBy: { savedAt: "desc" },
    });
    const biblioteca = (await applyUserBookPurchaseHistory(userId, userBookRecords))
      .filter((item) => item.saved || item.purchased);

    return NextResponse.json(biblioteca, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error("Erro ao buscar biblioteca:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar biblioteca") },
      { status: 500 }
    );
  }
}

// POST /api/biblioteca -> salva ou remove um livro na biblioteca do usuário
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
    const result = bibliotecaActionSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ erro: result.error.errors[0].message }, { status: 400 });
    }

    const { bookId, action } = result.data;
    const userId = (session.user as any).id;

    // Prevenção de IDOR: verifica que o livro existe
    const book = await prisma.book.findUnique({ where: { id: bookId }, select: { id: true } });
    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    if (action === "remove") {
      const existing = await prisma.userBook.findUnique({
        where: { userId_bookId: { userId, bookId } },
      });
      if (!existing) {
        return NextResponse.json({ erro: "Livro não encontrado na sua biblioteca" }, { status: 404 });
      }

      const item = await prisma.userBook.update({
        where: {
          userId_bookId: { userId, bookId },
        },
        data: { saved: false },
      });
      return NextResponse.json({ message: "Removido da biblioteca", item });
    }

    const item = await prisma.userBook.upsert({
      where: {
        userId_bookId: { userId, bookId },
      },
      update: { saved: true, savedAt: new Date() },
      create: {
        userId,
        bookId,
        saved: true,
        lastPageRead: 1,
      },
    });

    return NextResponse.json({ message: "Salvo na biblioteca", item }, { status: 201 });
  } catch (error: any) {
    console.error("Erro ao atualizar biblioteca:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao salvar na biblioteca") },
      { status: 500 }
    );
  }
}
