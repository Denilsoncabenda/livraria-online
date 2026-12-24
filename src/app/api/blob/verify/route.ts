import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { validateOrigin } from "@/lib/security";
import { FileValidationError, validateStoredBlobFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (!validateOrigin(request)) {
      return NextResponse.json({ error: "Origem da requisição não permitida" }, { status: 403 });
    }
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
      return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
    }

    const body = await request.json();
    if (
      typeof body?.fileUrl !== "string" ||
      (body?.kind !== "book" && body?.kind !== "cover")
    ) {
      return NextResponse.json({ error: "Upload inválido" }, { status: 400 });
    }

    const validated = await validateStoredBlobFile(body.fileUrl, body.kind);
    return NextResponse.json({ valid: true, detectedFormat: validated.detectedFormat });
  } catch (error) {
    if (error instanceof FileValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Falha na validação do upload Blob:", error);
    return NextResponse.json({ error: "Não foi possível validar o upload" }, { status: 500 });
  }
}
