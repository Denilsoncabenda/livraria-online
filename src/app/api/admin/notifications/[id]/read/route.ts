import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage, validateOrigin } from "@/lib/security";
import { notificationOwnerWhere } from "@/lib/notifications";

export const dynamic = "force-dynamic";
const idSchema = z.string().trim().min(1).max(191);

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    if (!validateOrigin(req)) return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const id = idSchema.safeParse(params.id);
    if (!id.success) return NextResponse.json({ erro: "Notificação inválida" }, { status: 400 });
    const userId = (session.user as any).id as string;
    const result = await prisma.notification.updateMany({ where: notificationOwnerWhere(userId, { id: id.data, unreadOnly: true }), data: { isRead: true, readAt: new Date() } });
    if (!result.count && !(await prisma.notification.count({ where: notificationOwnerWhere(userId, { id: id.data }) }))) {
      return NextResponse.json({ erro: "Notificação não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ sucesso: true });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao actualizar notificação") }, { status: 500 });
  }
}
