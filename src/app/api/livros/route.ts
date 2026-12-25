import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin } from "@/lib/security";
import { getCatalogPublicSetting } from "@/lib/settings";
import { canViewBookCatalog, publicBookSelect } from "@/lib/book-catalog";
import {
  FileValidationError,
  bookFileExists,
  getBookFilePath,
  isPrivateBookBlobUrl,
  isRemoteUrl,
  isVercelRuntime,
  validateStoredBlobFile,
  validateUploadedFile,
} from "@/lib/storage";
import fs from "fs";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

// GET /api/livros -> lista livros do catálogo (com busca opcional ?q= e filtro ?category=)
export async function GET(req: NextRequest) {
  try {
    const [session, settings] = await Promise.all([
      getServerSession(authOptions),
      getCatalogPublicSetting(),
    ]);
    if (!canViewBookCatalog(Boolean(session?.user), settings)) {
      return NextResponse.json(
        { erro: "O catálogo está disponível apenas para utilizadores autenticados" },
        {
          status: 401,
          headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
        },
      );
    }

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
      select: publicBookSelect,
    });

    return NextResponse.json(livros, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error("Erro ao listar livros:", error);
    return NextResponse.json(
      { erro: "Erro ao buscar livros" },
      {
        status: 500,
        headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
      },
    );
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

    if (
      !body.title ||
      !body.author ||
      !body.description ||
      typeof body.fileUrl !== "string" ||
      !body.fileUrl.trim()
    ) {
      return NextResponse.json(
        { erro: "Preencha todos os campos obrigatórios (título, autor, descrição e arquivo)" },
        { status: 400 }
      );
    }

    const fileUrl = body.fileUrl.trim();
    const format = body.format || "PDF";
    if (format !== "PDF" && format !== "EPUB") {
      return NextResponse.json({ erro: "Formato do livro inválido" }, { status: 400 });
    }
    const validPrivateBlob = isPrivateBookBlobUrl(fileUrl);
    const validLocalBook = !isRemoteUrl(fileUrl) && !isVercelRuntime() && bookFileExists(fileUrl);
    if (!validPrivateBlob && !validLocalBook) {
      return NextResponse.json(
        { erro: "O ficheiro do livro deve estar num Blob privado ou no armazenamento local de desenvolvimento" },
        { status: 400 },
      );
    }

    if (validPrivateBlob) {
      await validateStoredBlobFile(fileUrl, "book", format);
    } else {
      const localBytes = fs.readFileSync(getBookFilePath(fileUrl));
      const localFile = new File([new Uint8Array(localBytes)], fileUrl, {
        type: format === "PDF" ? "application/pdf" : "application/epub+zip",
      });
      await validateUploadedFile(localFile, "book", format);
    }

    const livro = await prisma.book.create({
      data: {
        title: body.title,
        author: body.author,
        description: body.description,
        category: body.category || "Geral",
        price: body.price !== undefined ? parseFloat(body.price) : 0,
        format,
        coverUrl: body.coverUrl || null,
        fileUrl,
        pages: body.pages ? parseInt(body.pages, 10) : null,
      },
    });

    return NextResponse.json(livro, {
      status: 201,
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    if (error instanceof FileValidationError) {
      return NextResponse.json({ erro: error.message }, { status: 400 });
    }
    console.error("Erro ao cadastrar livro:", error);
    return NextResponse.json({ erro: "Erro ao cadastrar o livro" }, { status: 500 });
  }
}
