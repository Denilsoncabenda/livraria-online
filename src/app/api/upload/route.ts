import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import fs from "fs";
import path from "path";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";

// POST /api/upload -> recebe um arquivo (PDF/EPUB ou Imagem de Capa) e salva de forma segura
// Protegido: Apenas usuários com role ADMIN podem fazer upload
export async function POST(req: NextRequest) {
  try {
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

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Sanitiza o nome do arquivo
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueFileName = `${Date.now()}-${sanitizedName}`;

    if (type === "cover") {
      // Salva capas na pasta pública para renderização rápida
      const publicUploads = path.join(process.cwd(), "public", "uploads");
      if (!fs.existsSync(publicUploads)) {
        fs.mkdirSync(publicUploads, { recursive: true });
      }
      fs.writeFileSync(path.join(publicUploads, uniqueFileName), buffer);
      return NextResponse.json({ fileUrl: `/uploads/${uniqueFileName}` }, { status: 201 });
    } else {
      // Salva arquivo real do livro no storage privado fora de /public
      const pastaDestino = path.join(process.cwd(), BOOKS_STORAGE_PATH);
      if (!fs.existsSync(pastaDestino)) {
        fs.mkdirSync(pastaDestino, { recursive: true });
      }
      fs.writeFileSync(path.join(pastaDestino, uniqueFileName), buffer);
      return NextResponse.json({ fileUrl: uniqueFileName }, { status: 201 });
    }
  } catch (error: any) {
    console.error("Erro no upload de arquivo:", error);
    return NextResponse.json({ erro: "Erro ao realizar upload do arquivo" }, { status: 500 });
  }
}
