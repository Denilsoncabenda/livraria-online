import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo, AuditAction } from "@/lib/audit-log";
import { buildOrderStatusNotification, createNotification } from "@/lib/notifications";
import { compareAndSetOrderState, lockOrderAndUserForTransition } from "@/lib/transaction-locks";
import { InvalidOrderTransitionError, resolveAdminOrderTransition } from "@/lib/order-transition";
import {
  getBookPurchaseRevocationUpdate,
  isAdministratorRole,
} from "@/lib/book-entitlement";

export const dynamic = "force-dynamic";

const orderIdSchema = z.string().trim().min(1, "ID do pedido inválido").max(191);

const patchOrderSchema = z
  .object({
    action: z.enum([
      "CONFIRM_PAYMENT",
      "REJECT_PAYMENT",
      "CANCEL_ORDER",
      "REFUND_ORDER",
    ]),
    paymentReference: z.string().trim().max(150).optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "CONFIRM_PAYMENT") {
      if (!data.paymentReference && !data.reason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Informe a referência de pagamento ou justificação da verificação externa.",
        });
      }
    } else if (!data.reason || data.reason.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Informe o motivo obrigatório da operação (mínimo 3 caracteres).",
      });
    }
  });

class AdminOrderActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// GET /api/admin/orders/[id] -> Detalhes completos, itens, histórico e auditoria relacionada
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || !isAdministratorRole((session.user as any).role)) {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const idCheck = orderIdSchema.safeParse(params.id);
    if (!idCheck.success) {
      return NextResponse.json({ erro: idCheck.error.errors[0].message }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: idCheck.data },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
        items: {
          orderBy: { createdAt: "asc" },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ erro: "Pedido não encontrado" }, { status: 404 });
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: { targetId: order.id },
      orderBy: { timestamp: "desc" },
      take: 30,
      select: {
        id: true,
        timestamp: true,
        action: true,
        userName: true,
        userEmail: true,
        role: true,
        ip: true,
        details: true,
      },
    });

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
        updatedAt: order.updatedAt.toISOString(),
        user: order.user,
        items: order.items.map((it) => ({
          id: it.id,
          bookId: it.bookId,
          bookTitle: it.bookTitle,
          unitPrice: Number(it.unitPrice),
          createdAt: it.createdAt.toISOString(),
        })),
        statusHistory: order.statusHistory.map((h) => ({
          id: h.id,
          previousOrderStatus: h.previousOrderStatus,
          newOrderStatus: h.newOrderStatus,
          previousPaymentStatus: h.previousPaymentStatus,
          newPaymentStatus: h.newPaymentStatus,
          changedById: h.changedById,
          reason: h.reason,
          createdAt: h.createdAt.toISOString(),
        })),
      },
      auditLogs: auditLogs.map((l) => ({
        ...l,
        timestamp: l.timestamp.toISOString(),
      })),
    });
  } catch (error: any) {
    console.error("Erro ao consultar detalhes do pedido:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar detalhes do pedido") },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/orders/[id] -> Executa acções da máquina de estados em transacção Serializable
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const clientInfo = extractClientInfo(req);

    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || !isAdministratorRole((session.user as any).role)) {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const adminId = (session.user as any).id as string;
    const adminEmail = (session.user as any).email as string | undefined;
    const adminName = (session.user as any).name as string | undefined;

    const idCheck = orderIdSchema.safeParse(params.id);
    if (!idCheck.success) {
      return NextResponse.json({ erro: idCheck.error.errors[0].message }, { status: 400 });
    }

    const body = await req.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const { action, paymentReference, reason } = parsed.data;

    const txResult = await prisma.$transaction(
      async (tx) => {
        const lockedState = await lockOrderAndUserForTransition(tx, idCheck.data);
        if (!lockedState) {
          throw new AdminOrderActionError('Pedido não encontrado', 404);
        }

        const orderSnapshot = await tx.order.findUnique({
          where: { id: idCheck.data },
          include: { items: true, user: { select: { id: true, name: true, email: true } } },
        });
        if (!orderSnapshot) {
          throw new AdminOrderActionError('Pedido não encontrado', 404);
        }

        const order = {
          ...orderSnapshot,
          status: lockedState.status,
          paymentStatus: lockedState.paymentStatus,
          paymentReference: lockedState.paymentReference,
          paidAt: lockedState.paidAt,
          completedAt: lockedState.completedAt,
          cancelledAt: lockedState.cancelledAt,
          notes: lockedState.notes,
          user: {
            ...orderSnapshot.user,
            name: lockedState.userName,
            email: lockedState.userEmail,
          },
        };
        const transition = resolveAdminOrderTransition({
          action,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentReference: order.paymentReference,
          paidAt: order.paidAt,
          completedAt: order.completedAt,
          cancelledAt: order.cancelledAt,
          now: new Date(),
        });
        const nextStatus = transition.status;
        const nextPaymentStatus = transition.paymentStatus;
        let nextReference = transition.paymentReference;
        const nextPaidAt = transition.paidAt;
        const nextCompletedAt = transition.completedAt;
        const nextCancelledAt = transition.cancelledAt;
        const auditAction = transition.auditAction;

        if (action === 'CONFIRM_PAYMENT') {
          if (paymentReference) {
            const refOwner = await tx.order.findUnique({
              where: { paymentReference },
              select: { id: true },
            });
            if (refOwner && refOwner.id !== order.id) {
              throw new AdminOrderActionError(
                'Esta referência de pagamento já está associada a outro pedido.',
                409
              );
            }
            nextReference = paymentReference;
          }

          for (const item of order.items) {
            await tx.userBook.upsert({
              where: { userId_bookId: { userId: order.userId, bookId: item.bookId } },
              update: { purchased: true, saved: true },
              create: {
                userId: order.userId,
                bookId: item.bookId,
                purchased: true,
                saved: true,
                lastPageRead: 1,
              },
            });
          }
        } else if (action === 'REFUND_ORDER') {
          for (const item of order.items) {
            const otherValidOrderCount = await tx.orderItem.count({
              where: {
                bookId: item.bookId,
                orderId: { not: order.id },
                order: {
                  userId: order.userId,
                  status: 'COMPLETED',
                  paymentStatus: 'PAID',
                },
              },
            });
            const revocationUpdate = getBookPurchaseRevocationUpdate(otherValidOrderCount > 0);
            if (revocationUpdate) {
              await tx.userBook.updateMany({
                where: { userId: order.userId, bookId: item.bookId },
                data: revocationUpdate,
              });
            }
          }
        }
        const claimed = await compareAndSetOrderState(tx, {
          id: order.id,
          expectedStatus: order.status,
          expectedPaymentStatus: order.paymentStatus,
          data: {
            status: nextStatus,
            paymentStatus: nextPaymentStatus,
            paymentReference: nextReference,
            paidAt: nextPaidAt,
            completedAt: nextCompletedAt,
            cancelledAt: nextCancelledAt,
            notes: reason || order.notes,
          },
        });
        if (!claimed) {
          throw new AdminOrderActionError(
            'O pedido foi alterado por outra operação. Actualize e tente novamente.',
            409
          );
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            previousOrderStatus: order.status,
            newOrderStatus: nextStatus,
            previousPaymentStatus: order.paymentStatus,
            newPaymentStatus: nextPaymentStatus,
            changedById: adminId,
            reason:
              reason ||
              (paymentReference
                ? `Confirmação administrativa (${paymentReference})`
                : "Confirmação administrativa"),
          },
        });

        const updatedOrder = await tx.order.findUnique({
          where: { id: order.id },
          include: {
            items: true,
            statusHistory: { orderBy: { createdAt: "asc" } },
          },
        });
        if (!updatedOrder) {
          throw new AdminOrderActionError('Pedido não encontrado', 404);
        }
        const notice = buildOrderStatusNotification({
          user: order.user,
          order: { id: updatedOrder.id, orderNumber: updatedOrder.orderNumber },
          action,
          orderStatus: updatedOrder.status,
          paymentStatus: updatedOrder.paymentStatus,
          reason: reason ?? undefined,
        });
        if (notice) await createNotification(tx, notice);

        return {
          previousStatus: order.status,
          previousPaymentStatus: order.paymentStatus,
          auditAction,
          updatedOrder,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      }
    );

    await logAudit({
      timestamp: new Date().toISOString(),
      action: txResult.auditAction,
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      targetId: txResult.updatedOrder.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: {
        orderNumber: txResult.updatedOrder.orderNumber,
        previousStatus: txResult.previousStatus,
        newStatus: txResult.updatedOrder.status,
        previousPaymentStatus: txResult.previousPaymentStatus,
        newPaymentStatus: txResult.updatedOrder.paymentStatus,
        paymentReference: txResult.updatedOrder.paymentReference,
        reason,
      },
    });

    return NextResponse.json({
      sucesso: true,
      order: {
        ...txResult.updatedOrder,
        totalAmount: Number(txResult.updatedOrder.totalAmount),
        paidAt: txResult.updatedOrder.paidAt?.toISOString() ?? null,
        completedAt: txResult.updatedOrder.completedAt?.toISOString() ?? null,
        cancelledAt: txResult.updatedOrder.cancelledAt?.toISOString() ?? null,
        createdAt: txResult.updatedOrder.createdAt.toISOString(),
        updatedAt: txResult.updatedOrder.updatedAt.toISOString(),
      },
    });
  } catch (error: any) {
    if (error instanceof InvalidOrderTransitionError) {
      return NextResponse.json({ erro: error.message }, { status: error.status });
    }
    if (error instanceof AdminOrderActionError) {
      return NextResponse.json({ erro: error.message }, { status: error.status });
    }
    if (error?.code === "P2034") {
      return NextResponse.json(
        { erro: "Conflito de concorrência ao actualizar o pedido. Tente novamente." },
        { status: 409 }
      );
    }
    if (error?.code === "P2002") {
      return NextResponse.json(
        { erro: "A referência de pagamento já está associada a outro pedido." },
        { status: 409 }
      );
    }
    console.error("Erro ao actualizar pedido:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao actualizar pedido") },
      { status: 500 }
    );
  }
}
