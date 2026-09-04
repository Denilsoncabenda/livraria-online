import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const livro = await prisma.book.findUnique({ where: { id: params.id } });

  if (!livro) {
    return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
  }

  return NextResponse.json(livro);
}
