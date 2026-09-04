import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getStoredSettings, saveStoredSettings, PlatformSettings } from "@/lib/settings";
import { z } from "zod";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  storeName: z.string().min(1).max(80).optional(),
  currencySymbol: z.string().min(1).max(5).optional(),
  catalogPublic: z.boolean().optional(),
  theme: z.enum(["light", "dark"]).optional(),
});

export async function GET() {
  try {
    const settings = await getStoredSettings();
    return NextResponse.json(settings);
  } catch (error: any) {
    return NextResponse.json({ erro: "Erro ao buscar configurações" }, { status: 500 });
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
    const result = settingsSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ erro: result.error.errors[0].message }, { status: 400 });
    }

    const current = await getStoredSettings();
    const data = result.data;

    const updated: PlatformSettings = {
      storeName: data.storeName !== undefined ? data.storeName.trim() : current.storeName,
      currencySymbol: data.currencySymbol !== undefined ? data.currencySymbol.trim() : current.currencySymbol,
      catalogPublic: data.catalogPublic !== undefined ? data.catalogPublic : current.catalogPublic,
    };

    await saveStoredSettings(updated);

    // Log de auditoria
    await logAudit({
      timestamp: new Date().toISOString(),
      action: "SETTINGS_UPDATE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { previous: current, updated },
    });

    return NextResponse.json({ sucesso: true, settings: updated });
  } catch (error: any) {
    console.error("Erro ao salvar configurações:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao salvar configurações") },
      { status: 500 }
    );
  }
}
