import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";
const querySchema = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) });

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!parsed.success) return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });
    const { page, pageSize } = parsed.data;
    const [total, announcements] = await Promise.all([
      prisma.notificationAnnouncement.count(),
      prisma.notificationAnnouncement.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { admin: { select: { name: true } }, _count: { select: { notifications: true } } },
      }),
    ]);
    const history = await Promise.all(announcements.map(async (item) => {
      const counts = await prisma.notificationDelivery.groupBy({
        by: ["status"],
        where: { notification: { announcementId: item.id } },
        _count: { _all: true },
      });
      const count = (status: string) => counts.find((row) => row.status === status)?._count._all ?? 0;
      return {
        id: item.id,
        title: item.title,
        message: item.message,
        type: item.type,
        audienceType: item.audienceType,
        createdAt: item.createdAt.toISOString(),
        adminName: item.admin.name,
        recipientCount: item._count.notifications,
        deliveries: { pending: count("PENDING"), processing: count("PROCESSING"), sent: count("SENT"), failed: count("FAILED") },
      };
    }));
    return NextResponse.json({ announcements: history, pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar o histórico de comunicados") }, { status: 500 });
  }
}
