import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin } from "@/lib/security";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

// GET /api/livros -> lista livros do catálogo (com busca opcional ?q= e filtro ?category=)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || undefined;
    const category = searchParams.get("category")?.trim() || undefined;

    const whereClause: any = {};

    if (q) {
      whereClause.OR = [
        { title: { contains: q } },
        { author: { contains: q } },
        { description: { contains: q } },
      ];
    }

    if (category && category !== "all") {
      whereClause.category = category;
    }

    const livros = await prisma.book.findMany({
      where: Object.keys(whereClause).length > 0 ? whereClause : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        author: true,
        description: true,
        category: true,
        price: true,
        format: true,
        coverUrl: true,
        pages: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(livros);
  } catch (error: any) {
    console.error("Erro ao listar livros:", error);
    return NextResponse.json({ erro: "Erro ao buscar livros" }, { status: 500 });
  }
}

// POST /api/livros -> cria um novo livro (rota restrita a ADMIN)
export async function POST(req: NextRequest) {
  try {
    // 1. Anti-CSRF / validação de origem
    if (!validateOrigin(req)) {
      return NextResponse.json(
        { erro: "Origem da requisição não permitida" },
        { status: 403 }
      );
    }

    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ erro: "Autenticação obrigatória" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { erro: "Apenas administradores podem cadastrar livros" },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (!body.title || !body.author || !body.description || !body.fileUrl) {
      return NextResponse.json(
        { erro: "Preencha todos os campos obrigatórios (título, autor, descrição e arquivo)" },
        { status: 400 }
      );
    }

    const livro = await prisma.book.create({
      data: {
        title: body.title,
        author: body.author,
        description: body.description,
        category: body.category || "Geral",
        price: body.price !== undefined ? parseFloat(body.price) : 0,
        format: body.format || "PDF",
        coverUrl: body.coverUrl || null,
        fileUrl: body.fileUrl,
        pages: body.pages ? parseInt(body.pages, 10) : null,
      },
    });

    return NextResponse.json(livro, { status: 201 });
  } catch (error: any) {
    console.error("Erro ao cadastrar livro:", error);
    return NextResponse.json({ erro: "Erro ao cadastrar o livro" }, { status: 500 });
  }
}
