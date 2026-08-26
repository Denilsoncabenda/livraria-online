import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// POST /api/comprar -> registra a compra/aquisição de um livro pelo usuário logado
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Você precisa estar conectado para comprar um livro" }, { status: 401 });
    }

    const { bookId } = await req.json();
    if (!bookId) {
      return NextResponse.json({ erro: "ID do livro é obrigatório" }, { status: 400 });
    }

    const userId = (session.user as any).id;

    const book = await prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    // Marca como comprado e salvo na biblioteca pessoal
    const userBook = await prisma.userBook.upsert({
      where: {
        userId_bookId: {
          userId,
          bookId,
        },
      },
      update: {
        purchased: true,
        saved: true,
      },
      create: {
        userId,
        bookId,
        purchased: true,
        saved: true,
        lastPageRead: 1,
      },
    });

    return NextResponse.json({
      message: "Livro adquirido com sucesso!",
      userBook,
    });
  } catch (error: any) {
    console.error("Erro ao processar compra:", error);
    return NextResponse.json({ erro: "Erro ao processar a compra" }, { status: 500 });
  }
}
