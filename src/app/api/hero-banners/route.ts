import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { getStoredBanners, saveStoredBanners } from "@/lib/banners";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { deleteStoredFileIfUnreferenced } from "@/lib/storage";

export const dynamic = "force-dynamic";

function isSafeBannerImageUrl(url: string): boolean {
  if (url.startsWith("/uploads/") || url.startsWith("/images/")) {
    return !url.includes("..");
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const slideStatSchema = z
  .object({
    value: z.string().trim().max(80).default(""),
    label: z.string().trim().max(120).default(""),
  })
  .default({ value: "", label: "" });

const heroSlideSchema = z.object({
  id: z.string().trim().min(1, "ID do slide obrigatório").max(100),
  eyebrow: z.string().trim().max(150).optional().default(""),
  headline: z.string().trim().min(1, "Título principal do slide é obrigatório").max(250),
  sub: z.string().trim().min(1, "Subtítulo do slide é obrigatório").max(1000),
  imageUrl: z
    .preprocess(
      (val) => (typeof val === "string" && val.trim() === "" ? null : val),
      z
        .string()
        .trim()
        .max(1000)
        .refine(isSafeBannerImageUrl, "URL de imagem do banner inválido ou não permitido")
        .nullable()
        .optional()
    )
    .transform((val) => val ?? null),
  stat1: slideStatSchema,
  stat2: slideStatSchema,
});

const heroBannersSchema = z.object({
  slides: z
    .array(heroSlideSchema)
    .min(1, "Deve manter pelo menos 1 slide na vitrine")
    .max(15, "Máximo de 15 slides permitido"),
});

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
    const parsed = heroBannersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Dados de banners inválidos" },
        { status: 400 }
      );
    }

    const newSlides = parsed.data.slides;
    const previousSlides = await getStoredBanners();

    await saveStoredBanners(newSlides);

    // Limpeza segura de imagens que deixaram de constar nos slides guardados
    const activeImageUrls = new Set(
      newSlides.map((s) => s.imageUrl).filter((u): u is string => Boolean(u))
    );
    const removedUrls = Array.from(
      new Set(
        previousSlides
          .map((s) => s.imageUrl)
          .filter(
            (u): u is string =>
              typeof u === "string" && u.length > 0 && !activeImageUrls.has(u)
          )
      )
    );

    for (const oldUrl of removedUrls) {
      await deleteStoredFileIfUnreferenced(oldUrl, "cover");
    }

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
      details: { totalSlides: newSlides.length },
    });

    return NextResponse.json({ sucesso: true, slides: newSlides });
  } catch (error: any) {
    console.error("Erro ao salvar banners:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao salvar banners") },
      { status: 500 }
    );
  }
}
