import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCatalogPublicSetting } from "@/lib/settings";
import { canViewBookCatalog, publicBookSelect } from "@/lib/book-catalog";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const [session, settings] = await Promise.all([
    getServerSession(authOptions),
    getCatalogPublicSetting(),
  ]);
  const noStoreHeaders = {
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
  };

  if (!canViewBookCatalog(Boolean(session?.user), settings)) {
    return NextResponse.json(
      { erro: "O catálogo está disponível apenas para utilizadores autenticados" },
      { status: 401, headers: noStoreHeaders },
    );
  }

  const livro = await prisma.book.findUnique({
    where: { id: params.id },
    select: publicBookSelect,
  });

  if (!livro) {
    return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404, headers: noStoreHeaders });
  }

  return NextResponse.json(livro, { headers: noStoreHeaders });
}
