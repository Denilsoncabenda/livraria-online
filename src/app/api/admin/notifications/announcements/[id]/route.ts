import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";
const idSchema = z.string().trim().min(1).max(191);
const querySchema = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) });

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const parsed = idSchema.safeParse(params.id);
    if (!parsed.success) return NextResponse.json({ erro: "Comunicado inválido" }, { status: 400 });
    const parsedQuery = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsedQuery.success) return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });
    const { page, pageSize } = parsedQuery.data;
    const announcement = await prisma.notificationAnnouncement.findUnique({
      where: { id: parsed.data },
      include: { admin: { select: { name: true } } },
    });
    if (!announcement) return NextResponse.json({ erro: "Comunicado não encontrado" }, { status: 404 });
    const where = { announcementId: announcement.id };
    const [total, notifications] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, isActive: true } },
          emailDelivery: { select: { id: true, status: true, attempts: true, sentAt: true, errorMessage: true, nextAttemptAt: true } },
        },
      }),
    ]);
    return NextResponse.json({
      announcement: {
        id: announcement.id,
        title: announcement.title,
        message: announcement.message,
        type: announcement.type,
        audienceType: announcement.audienceType,
        createdAt: announcement.createdAt.toISOString(),
        adminName: announcement.admin.name,
        recipients: notifications.map((row) => ({
          id: row.user.id,
          name: row.user.name,
          email: row.user.email,
          isActive: row.user.isActive,
          delivery: row.emailDelivery ? {
            id: row.emailDelivery.id,
            status: row.emailDelivery.status,
            attempts: row.emailDelivery.attempts,
            sentAt: row.emailDelivery.sentAt?.toISOString() ?? null,
            nextAttemptAt: row.emailDelivery.nextAttemptAt.toISOString(),
            errorMessage: row.emailDelivery.errorMessage,
          } : null,
        })),
      },
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar o comunicado") }, { status: 500 });
  }
}
