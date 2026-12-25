import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import {
  FileValidationError,
  buildUniqueFileName,
  saveBookFile,
  saveCoverFile,
  isVercelRuntime,
  validateUploadedFile,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

// POST /api/upload -> recebe um arquivo PDF/EPUB ou imagem de capa.
export async function POST(req: NextRequest) {
  try {
    if (isVercelRuntime()) {
      return NextResponse.json(
        { erro: "Na Vercel, os ficheiros devem ser enviados directamente para o Vercel Blob." },
        { status: 413 }
      );
    }

    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisicao nao permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ erro: "Nao autenticado" }, { status: 401 });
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
    const type = (formData.get("type") as string) || "book";

    if (!file) {
      return NextResponse.json({ erro: "Nenhum arquivo enviado" }, { status: 400 });
    }

    if (type !== "book" && type !== "cover") {
      return NextResponse.json({ erro: "Tipo de upload invalido" }, { status: 400 });
    }

    const { buffer } = await validateUploadedFile(file, type);
    const uniqueFileName = buildUniqueFileName(file.name);
    const fileUrl =
      type === "cover"
        ? await saveCoverFile(file, uniqueFileName, buffer)
        : await saveBookFile(file, uniqueFileName, buffer);

    return NextResponse.json({ fileUrl }, {
      status: 201,
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    if (error instanceof FileValidationError) {
      return NextResponse.json({ erro: error.message }, { status: 400 });
    }
    console.error("Erro no upload de arquivo:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao realizar upload do arquivo") },
      { status: 500 }
    );
  }
}
