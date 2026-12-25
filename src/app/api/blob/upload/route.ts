import { handleUpload } from "@vercel/blob/client";
import { getServerSession } from "next-auth";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { validateOrigin } from "@/lib/security";
import { getBlobUploadPolicy } from "@/lib/blob-upload-policy";
import { isVercelRuntime } from "@/lib/storage";

export const dynamic = "force-dynamic";

const privateBookToken = process.env.PRIVATE_BOOKS_READ_WRITE_TOKEN;
const publicCoverToken = process.env.PUBLIC_COVERS_READ_WRITE_TOKEN;

export async function GET() {
  return NextResponse.json({ enabled: isVercelRuntime() });
}

function parseClientPayload(value: string | null): { kind: "book" | "cover" } | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed?.kind === "book" || parsed?.kind === "cover" ? parsed : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const isTokenRequest = body?.type === "blob.generate-client-token";

    if (isTokenRequest && !validateOrigin(request)) {
      return NextResponse.json({ error: "Origem da requisição não permitida" }, { status: 403 });
    }

    if (isTokenRequest) {
      const session = await getServerSession(authOptions);
      if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
        return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
      }
    }

    const payload = isTokenRequest ? parseClientPayload(body?.payload?.clientPayload) : null;
    const kind = payload?.kind;
    const token = kind === "book" ? privateBookToken : kind === "cover" ? publicCoverToken : undefined;
   // Diagnóstico temporário do token Blob
    if (isTokenRequest) {
      const t = token ?? "";

      console.log("Diagnóstico Blob:", {
        kind,
        presente: Boolean(t),
        prefixoRw: t.startsWith("vercel_blob_rw_"),
        pareceStoreId: t.startsWith("store_"),
        segmentos: t.split("_").length,
        espacosNasPontas: t !== t.trim(),
      });
    }
    if (isTokenRequest && !token) {
      return NextResponse.json({ error: "Armazenamento Blob não configurado" }, { status: 503 });
    }

    const result = await handleUpload({
      request,
      body,
      token,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const uploadKind = parseClientPayload(clientPayload)?.kind;
        const policy = uploadKind ? getBlobUploadPolicy(uploadKind, pathname) : null;
        if (!policy) {
          throw new Error("Caminho de upload inválido");
        }

        return {
          allowedContentTypes: policy.allowedContentTypes,
          maximumSizeInBytes: policy.maximumSizeInBytes,
          addRandomSuffix: false,
          allowOverwrite: false,
          validUntil: Date.now() + 15 * 60 * 1000,
        };
      },
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error) {
    console.error("Falha no fluxo de upload directo Blob:", error);
    return NextResponse.json({ error: "Não foi possível autorizar o upload" }, { status: 400 });
  }
}
