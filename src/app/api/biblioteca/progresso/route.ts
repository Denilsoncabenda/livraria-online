import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// POST /api/biblioteca/progresso -> atualiza a última página lida
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const { bookId, page } = await req.json();

    if (!bookId || typeof page !== "number") {
      return NextResponse.json({ erro: "Dados de progresso inválidos" }, { status: 400 });
    }

    const userId = (session.user as any).id;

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
    return NextResponse.json({ erro: "Erro ao salvar progresso" }, { status: 500 });
  }
}
