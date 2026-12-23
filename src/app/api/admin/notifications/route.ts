import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAnnouncement, notificationOwnerWhere } from "@/lib/notifications";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { getSafeErrorMessage, validateOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  filter: z.enum(["all", "unread", "read"]).default("all"),
});
const announcementSchema = z.object({
  idempotencyKey: z.string().uuid(),
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(5000),
  type: z.enum(["INFO", "WARNING", "ANNOUNCEMENT"]),
  audience: z.discriminatedUnion("type", [
    z.object({ type: z.literal("ALL_ACTIVE") }),
    z.object({ type: z.literal("SINGLE_USER"), userId: z.string().trim().min(1).max(191) }),
  ]),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });
    const userId = (session.user as any).id as string;
    const { page, pageSize, filter } = parsed.data;
    const where = notificationOwnerWhere(userId, { filter });
    const [total, unreadCount, rows] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.count({ where: notificationOwnerWhere(userId, { unreadOnly: true }) }),
      prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { announcement: { select: { title: true, message: true } } },
      }),
    ]);
    return NextResponse.json({
      notifications: rows.map((row) => ({
        id: row.id,
        title: row.title ?? row.announcement?.title ?? "Notificação",
        message: row.message ?? row.announcement?.message ?? "",
        type: row.type,
        isRead: row.isRead,
        readAt: row.readAt?.toISOString() ?? null,
        link: row.link,
        createdAt: row.createdAt.toISOString(),
      })),
      unreadCount,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar notificações") }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!validateOrigin(req)) return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const adminId = (session.user as any).id as string;
    const clientInfo = extractClientInfo(req);
    const limit = rateLimit(`admin-announcements:${adminId}`, { max: 5, windowMs: 60_000, blockDurationMs: 60_000 });
    if (!limit.success) return NextResponse.json({ erro: "Muitos comunicados em sequência. Aguarde um momento." }, { status: 429 });
    const parsed = announcementSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ erro: parsed.error.errors[0]?.message ?? "Dados inválidos" }, { status: 400 });

    const result = await createAnnouncement({
      adminId,
      idempotencyKey: parsed.data.idempotencyKey,
      title: parsed.data.title,
      message: parsed.data.message,
      type: parsed.data.type,
      targetUserId: parsed.data.audience.type === "SINGLE_USER" ? parsed.data.audience.userId : undefined,
    });
    if (!result.alreadyExists) await logAudit({
      timestamp: new Date().toISOString(),
      action: parsed.data.audience.type === "ALL_ACTIVE" ? "ADMIN_ANNOUNCEMENT_SEND_ALL" : "ADMIN_ANNOUNCEMENT_SEND",
      userId: adminId,
      userEmail: (session.user as any).email,
      userName: (session.user as any).name,
      role: "ADMIN",
      targetId: result.announcement.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { title: parsed.data.title, type: parsed.data.type, audience: parsed.data.audience.type, recipientCount: result.recipientCount },
    });
    return NextResponse.json({ sucesso: true, alreadyExists: result.alreadyExists, announcementId: result.announcement.id, recipientCount: result.recipientCount }, { status: result.alreadyExists ? 200 : 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registar comunicado";
    const status = message.includes("não existe ou tem a conta desactivada") ? 400 : 500;
    return NextResponse.json({ erro: status === 400 ? message : getSafeErrorMessage(error, "Erro ao registar comunicado") }, { status });
  }
}
