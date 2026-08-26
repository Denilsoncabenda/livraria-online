import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookFileExists, getBookFilePath } from "@/lib/storage";
import fs from "fs";

// GET /api/livros/[id]/stream -> envia stream inline do PDF para o leitor online
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    const livro = await prisma.book.findUnique({
      where: { id: params.id },
    });

    if (!livro) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    const isFree = Number(livro.price) === 0;

    // Se o livro for pago, verifica se o usuário logado tem permissão
    if (!isFree) {
      if (!session?.user) {
        return NextResponse.json({ erro: "Autenticação necessária para ler este livro" }, { status: 401 });
      }

      const userId = (session.user as any).id;
      const userRole = (session.user as any).role;

      if (userRole !== "ADMIN") {
        const userBook = await prisma.userBook.findUnique({
          where: {
            userId_bookId: { userId, bookId: livro.id },
          },
        });

        if (!userBook?.purchased) {
          return NextResponse.json({ erro: "Você precisa adquirir este livro para lê-lo na íntegra" }, { status: 403 });
        }
      }
    }

    if (!bookFileExists(livro.fileUrl)) {
      return NextResponse.json({ erro: "Arquivo do livro não encontrado no servidor" }, { status: 404 });
    }

    const filePath = getBookFilePath(livro.fileUrl);
    const fileBuffer = fs.readFileSync(filePath);
    const fileStat = fs.statSync(filePath);

    // Retorna a resposta binária direta como Uint8Array para compatibilidade universal
    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": livro.format === "PDF" ? "application/pdf" : "application/epub+zip",
        "Content-Length": fileStat.size.toString(),
        "Accept-Ranges": "bytes",
        "Content-Disposition": `inline; filename="${encodeURIComponent(livro.title)}.${livro.format.toLowerCase()}"`,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    });
  } catch (error: any) {
    console.error("Erro ao servir stream do livro:", error);
    return NextResponse.json({ erro: "Erro ao carregar o livro" }, { status: 500 });
  }
}
