import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";

// GET /api/orders/[id] -> Consulta detalhes de um pedido do próprio utilizador (protecção IDOR)
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const order = await prisma.order.findUnique({
      where: { id: params.id },
      include: {
        items: {
          select: {
            id: true,
            bookId: true,
            bookTitle: true,
            unitPrice: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            previousOrderStatus: true,
            newOrderStatus: true,
            previousPaymentStatus: true,
            newPaymentStatus: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    if (!order || order.userId !== userId) {
      return NextResponse.json({ erro: "Pedido não encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        paymentReference: order.paymentReference,
        totalAmount: Number(order.totalAmount),
        currency: order.currency,
        notes: order.notes,
        paidAt: order.paidAt?.toISOString() ?? null,
        completedAt: order.completedAt?.toISOString() ?? null,
        cancelledAt: order.cancelledAt?.toISOString() ?? null,
        createdAt: order.createdAt.toISOString(),
        items: order.items.map((it) => ({
          id: it.id,
          bookId: it.bookId,
          bookTitle: it.bookTitle,
          unitPrice: Number(it.unitPrice),
        })),
        statusHistory: order.statusHistory.map((h) => ({
          ...h,
          createdAt: h.createdAt.toISOString(),
        })),
      },
    });
  } catch (error: any) {
    console.error("Erro ao consultar pedido:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao consultar pedido") },
      { status: 500 }
    );
  }
}
