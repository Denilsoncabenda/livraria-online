import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { put } from "@vercel/blob";
import fs from "fs";
import path from "path";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";
const ALLOWED_BOOK_MIME_TYPES = ["application/pdf", "application/epub+zip"];
const ALLOWED_COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BOOK_SIZE = 50 * 1024 * 1024;
const MAX_COVER_SIZE = 5 * 1024 * 1024;

function sanitizeFileName(name: string): string {
  const base = path.basename(name);
  return base.replace(/[^a-zA-Z0-9.-]/g, "_");
}

function isVercelBlobEnabled(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

async function saveBookFile(bookFile: File, uniqueFileName: string): Promise<string> {
  if (isVercelBlobEnabled()) {
    const blob = await put(`books/${uniqueFileName}`, bookFile, {
      access: "public",
      addRandomSuffix: false,
    });
    return blob.url;
  } else {
    const booksDir = path.join(process.cwd(), BOOKS_STORAGE_PATH);
    if (!fs.existsSync(booksDir)) fs.mkdirSync(booksDir, { recursive: true });
    const bookBuffer = Buffer.from(await bookFile.arrayBuffer());
    fs.writeFileSync(path.join(booksDir, uniqueFileName), bookBuffer);
    return uniqueFileName; // Nome do ficheiro local
  }
}

async function saveCoverFile(coverFile: File, uniqueFileName: string): Promise<string> {
  if (isVercelBlobEnabled()) {
    const blob = await put(`covers/${uniqueFileName}`, coverFile, {
      access: "public",
      addRandomSuffix: false,
    });
    return blob.url;
  } else {
    const publicUploads = path.join(process.cwd(), "public", "uploads");
    if (!fs.existsSync(publicUploads)) fs.mkdirSync(publicUploads, { recursive: true });
    const coverBuffer = Buffer.from(await coverFile.arrayBuffer());
    fs.writeFileSync(path.join(publicUploads, uniqueFileName), coverBuffer);
    return `/uploads/${uniqueFileName}`;
  }
}

// POST /api/admin/books -> Cadastra um novo livro com arquivo e capa
export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    // 1. Anti-CSRF
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const adminId = (session.user as any).id;
    const adminEmail = (session.user as any).email;
    const adminName = (session.user as any).name;

    const formData = await req.formData();
    const title = (formData.get("title") as string)?.trim();
    const author = (formData.get("author") as string)?.trim();
    const category = (formData.get("category") as string)?.trim() || "Geral";
    const price = Math.max(0, parseFloat((formData.get("price") as string) || "0"));
    const format = ((formData.get("format") as string) || "PDF") as "PDF" | "EPUB";
    const description = (formData.get("description") as string)?.trim() || "";

    const bookFile = formData.get("bookFile") as File | null;
    const coverFile = formData.get("coverFile") as File | null;

    if (!title || !author || !description || !bookFile) {
      return NextResponse.json(
        { erro: "Preencha todos os campos obrigatórios (título, autor, descrição e arquivo)" },
        { status: 400 }
      );
    }

    if (bookFile.size > MAX_BOOK_SIZE) {
      return NextResponse.json({ erro: "Arquivo do livro excede o tamanho máximo de 50MB" }, { status: 400 });
    }
    if (bookFile.type && !ALLOWED_BOOK_MIME_TYPES.includes(bookFile.type)) {
      return NextResponse.json({ erro: "Formato do livro inválido. Aceite: PDF ou EPUB" }, { status: 400 });
    }

    // Salvar arquivo do livro
    const sanitizedBookName = sanitizeFileName(bookFile.name);
    const uniqueBookFileName = `${Date.now()}-${sanitizedBookName}`;
    const fileUrl = await saveBookFile(bookFile, uniqueBookFileName);

    // Salvar capa
    let coverUrl: string | null = null;
    if (coverFile && coverFile.size > 0) {
      if (coverFile.size > MAX_COVER_SIZE) {
        return NextResponse.json({ erro: "A imagem de capa excede o limite de 5MB" }, { status: 400 });
      }
      if (coverFile.type && !ALLOWED_COVER_MIME_TYPES.includes(coverFile.type)) {
        return NextResponse.json({ erro: "Formato de imagem de capa inválido. Aceite: JPEG, PNG, WEBP" }, { status: 400 });
      }
      const sanitizedCoverName = sanitizeFileName(coverFile.name);
      const uniqueCoverFileName = `${Date.now()}-${sanitizedCoverName}`;
      coverUrl = await saveCoverFile(coverFile, uniqueCoverFileName);
    }

    // Criar registro no banco
    const book = await prisma.book.create({
      data: {
        title,
        author,
        category,
        price,
        format,
        description,
        fileUrl,
        coverUrl,
      },
    });

    // Log de auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_CREATE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      targetId: book.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { title: book.title, price: Number(book.price), format: book.format },
    });

    return NextResponse.json({ sucesso: true, book }, { status: 201 });
  } catch (error: any) {
    console.error("Erro ao cadastrar livro no admin:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao cadastrar livro") },
      { status: 500 }
    );
  }
}
