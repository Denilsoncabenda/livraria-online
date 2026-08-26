import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/biblioteca -> lista os livros salvos/comprados pelo usuário logado
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const biblioteca = await prisma.userBook.findMany({
      where: {
        userId,
        OR: [{ saved: true }, { purchased: true }],
      },
      include: {
        book: true,
      },
      orderBy: { savedAt: "desc" },
    });

    return NextResponse.json(biblioteca);
  } catch (error: any) {
    console.error("Erro ao buscar biblioteca:", error);
    return NextResponse.json({ erro: "Erro ao carregar biblioteca" }, { status: 500 });
  }
}

// POST /api/biblioteca -> salva ou remove um livro na biblioteca do usuário
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const { bookId, action } = await req.json();
    const userId = (session.user as any).id;

    if (!bookId) {
      return NextResponse.json({ erro: "ID do livro obrigatório" }, { status: 400 });
    }

    if (action === "remove") {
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
      update: { saved: true },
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
    return NextResponse.json({ erro: "Erro ao salvar na biblioteca" }, { status: 500 });
  }
}
