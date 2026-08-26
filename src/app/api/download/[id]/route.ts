import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookFileExists, getBookFilePath } from "@/lib/storage";
import fs from "fs";

// GET /api/download/[id] -> baixa o arquivo do livro, se o usuário tiver acesso
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ erro: "Não autenticado. Faça login para baixar." }, { status: 401 });
  }

  const livro = await prisma.book.findUnique({ where: { id: params.id } });
  if (!livro) {
    return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
  }

  const userId = (session.user as any).id;
  const userRole = (session.user as any).role;
  const isFree = Number(livro.price) === 0;

  if (userRole !== "ADMIN" && !isFree) {
    const acesso = await prisma.userBook.findUnique({
      where: {
        userId_bookId: { userId, bookId: livro.id },
      },
    });

    if (!acesso?.purchased) {
      return NextResponse.json({ erro: "Você precisa comprar este livro para poder baixá-lo" }, { status: 403 });
    }
  }

  if (!bookFileExists(livro.fileUrl)) {
    return NextResponse.json({ erro: "Arquivo não encontrado no servidor" }, { status: 404 });
  }

  const filePath = getBookFilePath(livro.fileUrl);
  const buffer = fs.readFileSync(filePath);
  const sanitizedTitle = livro.title.replace(/[^a-zA-Z0-9_-]/g, "_");

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": livro.format === "PDF" ? "application/pdf" : "application/epub+zip",
      "Content-Length": buffer.length.toString(),
      "Content-Disposition": `attachment; filename="${sanitizedTitle}.${livro.format.toLowerCase()}"`,
    },
  });
}
