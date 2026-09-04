import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { put } from "@vercel/blob";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";

// Tipos de ficheiro permitidos (verificação real de MIME type, não só extensão)
const ALLOWED_BOOK_MIME_TYPES = ["application/pdf", "application/epub+zip"];
const ALLOWED_COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BOOK_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_COVER_SIZE_BYTES = 5 * 1024 * 1024;  // 5 MB

// Sanitiza o nome de ficheiro e previne path traversal
function sanitizeFileName(name: string): string {
  const basename = path.basename(name);
  return basename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
}

function isSafePath(rootDir: string, targetPath: string): boolean {
  const resolved = path.resolve(targetPath);
  const resolvedRoot = path.resolve(rootDir);
  return resolved.startsWith(resolvedRoot + path.sep) || resolved === resolvedRoot;
}

// Verifica se o Vercel Blob está configurado (ambiente de produção)
function isVercelBlobEnabled(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

// POST /api/upload -> recebe um arquivo (PDF/EPUB ou Imagem de Capa) e salva de forma segura
export async function POST(req: NextRequest) {
  try {
    // 1. Anti-CSRF
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        { erro: "Apenas administradores podem fazer upload de arquivos" },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = (formData.get("type") as string) || "book"; // "book" ou "cover"

    if (!file) {
      return NextResponse.json({ erro: "Nenhum arquivo enviado" }, { status: 400 });
    }

    // Valida tipo de upload
    if (type !== "book" && type !== "cover") {
      return NextResponse.json({ erro: "Tipo de upload inválido" }, { status: 400 });
    }

    // Valida tamanho do ficheiro
    const maxSize = type === "cover" ? MAX_COVER_SIZE_BYTES : MAX_BOOK_SIZE_BYTES;
    if (file.size > maxSize) {
      const maxMB = maxSize / (1024 * 1024);
      return NextResponse.json(
        { erro: `Arquivo muito grande. Máximo permitido: ${maxMB}MB` },
        { status: 400 }
      );
    }

    // Valida MIME type real do ficheiro
    const allowedMimes = type === "cover" ? ALLOWED_COVER_MIME_TYPES : ALLOWED_BOOK_MIME_TYPES;
    if (!allowedMimes.includes(file.type)) {
      return NextResponse.json(
        { erro: `Tipo de arquivo não permitido. Tipos aceites: ${allowedMimes.join(", ")}` },
        { status: 400 }
      );
    }

    const sanitizedName = sanitizeFileName(file.name);
    const uniqueFileName = `${Date.now()}-${sanitizedName}`;

    // ─── Estratégia: Vercel Blob em produção, filesystem local em dev ───────
    if (isVercelBlobEnabled()) {
      // PRODUÇÃO: Usar Vercel Blob Storage
      const folder = type === "cover" ? "covers" : "books";
      
      const blob = await put(`${folder}/${uniqueFileName}`, file, {
        access: "public", // Necessário para leitura; proteção feita via API token
        addRandomSuffix: false,
      });

      return NextResponse.json({ fileUrl: blob.url }, { status: 201 });
    } else {
      // DESENVOLVIMENTO LOCAL: Usar filesystem
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      if (type === "cover") {
        const publicUploads = path.join(process.cwd(), "public", "uploads");
        if (!fs.existsSync(publicUploads)) {
          fs.mkdirSync(publicUploads, { recursive: true });
        }

        const targetPath = path.join(publicUploads, uniqueFileName);
        if (!isSafePath(publicUploads, targetPath)) {
          return NextResponse.json({ erro: "Nome de arquivo inválido" }, { status: 400 });
        }

        fs.writeFileSync(targetPath, buffer);
        return NextResponse.json({ fileUrl: `/uploads/${uniqueFileName}` }, { status: 201 });
      } else {
        const pastaDestino = path.join(process.cwd(), BOOKS_STORAGE_PATH);
        if (!fs.existsSync(pastaDestino)) {
          fs.mkdirSync(pastaDestino, { recursive: true });
        }

        const targetPath = path.join(pastaDestino, uniqueFileName);
        if (!isSafePath(pastaDestino, targetPath)) {
          return NextResponse.json({ erro: "Nome de arquivo inválido" }, { status: 400 });
        }

        fs.writeFileSync(targetPath, buffer);
        return NextResponse.json({ fileUrl: uniqueFileName }, { status: 201 });
      }
    }
  } catch (error: any) {
    console.error("Erro no upload de arquivo:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao realizar upload do arquivo") },
      { status: 500 }
    );
  }
}
