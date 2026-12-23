import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";
import { notificationOwnerWhere } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  filter: z.enum(["all", "unread", "read"]).default("all"),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "USER") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }
    const userId = (session.user as any).id as string;
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) {
      return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });
    }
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
    console.error("Erro ao carregar notificações:", error);
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar notificações") }, { status: 500 });
  }
}
