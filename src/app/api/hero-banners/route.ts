import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getStoredBanners, saveStoredBanners } from "@/lib/banners";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const slides = await getStoredBanners();
    return NextResponse.json(slides);
  } catch (error: any) {
    return NextResponse.json([], { status: 500 });
  }
}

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

    const body = await req.json();
    if (!Array.isArray(body.slides)) {
      return NextResponse.json({ erro: "Formato inválido" }, { status: 400 });
    }

    await saveStoredBanners(body.slides);

    // Log de auditoria
    await logAudit({
      timestamp: new Date().toISOString(),
      action: "BANNER_UPDATE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { totalSlides: body.slides.length },
    });

    return NextResponse.json({ sucesso: true, slides: body.slides });
  } catch (error: any) {
    console.error("Erro ao salvar banners:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao salvar banners") },
      { status: 500 }
    );
  }
}
