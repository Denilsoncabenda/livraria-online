import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage, validateOrigin } from "@/lib/security";
import { notificationOwnerWhere } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  try {
    if (!validateOrigin(req)) return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "USER") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }
    const result = await prisma.notification.updateMany({
      where: notificationOwnerWhere((session.user as any).id, { unreadOnly: true }),
      data: { isRead: true, readAt: new Date() },
    });
    return NextResponse.json({ sucesso: true, updated: result.count });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao actualizar notificações") }, { status: 500 });
  }
}
