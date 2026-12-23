import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";
import { notificationOwnerWhere } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "USER") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }
    const unreadCount = await prisma.notification.count({
      where: notificationOwnerWhere((session.user as any).id, { unreadOnly: true }),
    });
    return NextResponse.json({ unreadCount });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar notificações") }, { status: 500 });
  }
}
