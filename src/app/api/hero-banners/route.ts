import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getStoredBanners, saveStoredBanners } from "@/lib/banners";

export async function GET() {
  const slides = getStoredBanners();
  return NextResponse.json(slides);
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const body = await req.json();
    if (!Array.isArray(body.slides)) {
      return NextResponse.json({ erro: "Formato inválido" }, { status: 400 });
    }

    saveStoredBanners(body.slides);
    return NextResponse.json({ sucesso: true, slides: body.slides });
  } catch (error: any) {
    console.error("Erro ao salvar banners:", error);
    return NextResponse.json({ erro: "Erro ao salvar banners" }, { status: 500 });
  }
}
