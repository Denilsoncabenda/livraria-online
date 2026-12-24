import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getStoredSettings } from "./settings";
import { logAudit, DeviceInfo } from "./audit-log";
import { buildOrderReceivedNotification, buildOrderStatusNotification, createNotification } from "./notifications";
import { applyPurchaseHistory } from "./book-entitlement";
import { lockUserForOrderCreation } from "./transaction-locks";

export class OrderDomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "OrderDomainError";
    this.status = status;
  }
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ORD-${datePart}-${randPart}`;
}

export interface CreateOrderInput {
  userId: string;
  userEmail?: string;
  userName?: string;
  bookIds: string[];
  paymentMethod?: string;
  idempotencyKey?: string;
  clientInfo?: {
    ip: string;
    device: DeviceInfo;
    location: string;
    userAgent: string;
  };
}

/**
 * Integração futura com Gateway de Pagamentos:
 * Actualmente desactivada por não existir gateway configurado no ambiente.
 * Quando um gateway (ex.: Multicaixa Express, Stripe, etc.) for integrado,
 * o endpoint de webhook deverá validar a assinatura HMAC/criptográfica do
 * fornecedor antes de transitar `PENDING -> PAID/COMPLETED`.
 */
export const PAYMENT_GATEWAY_ENABLED = false;

export async function createOrderForUser(input: CreateOrderInput) {
  const uniqueBookIds = Array.from(new Set(input.bookIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueBookIds.length === 0) {
    throw new OrderDomainError("Seleccione pelo menos um livro para o pedido.", 400);
  }
  if (uniqueBookIds.length !== input.bookIds.length) {
    throw new OrderDomainError("O pedido contém livros duplicados.", 400);
  }

  const settings = await getStoredSettings();
  const currency = settings.currencySymbol || "Kz";
  const sortedKey = [...uniqueBookIds].sort().join(",");

  const txResult = await prisma.$transaction(
    async (tx) => {
      // Serializa criações do mesmo utilizador antes de ler pedidos ou aquisições.
      const dbUser = await lockUserForOrderCreation(tx, input.userId);
      if (!dbUser || !dbUser.isActive) {
        throw new OrderDomainError("Conta inactiva ou não encontrada.", 403);
      }

      if (dbUser.role === "ADMIN") {
        throw new OrderDomainError(
          "Administradores não podem efectuar compras através da conta administrativa.",
          403
        );
      }

      // 1. Idempotência explícita por (userId, idempotencyKey)
      if (input.idempotencyKey) {
        const existingByKey = await tx.order.findUnique({
          where: {
            userId_idempotencyKey: {
              userId: input.userId,
              idempotencyKey: input.idempotencyKey,
            },
          },
          include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
        });
        if (existingByKey) {
          return { order: existingByKey, idempotent: true };
        }
      }

      // 2. Evita pedidos PENDING duplicados para exactamente os mesmos livros do mesmo utilizador
      const pendingOrders = await tx.order.findMany({
        where: {
          userId: input.userId,
          status: "PENDING",
          paymentStatus: "PENDING",
        },
        include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      for (const pending of pendingOrders) {
        const pendingKey = pending.items.map((i) => i.bookId).sort().join(",");
        if (pendingKey === sortedKey) {
          return { order: pending, idempotent: true };
        }
      }

      // 3. Carregar livros exclusivamente do servidor (ignora qualquer preço do cliente)
      const books = await tx.book.findMany({
        where: { id: { in: uniqueBookIds } },
        select: { id: true, title: true, price: true, format: true },
      });

      if (books.length !== uniqueBookIds.length) {
        throw new OrderDomainError("Um ou mais livros seleccionados não foram encontrados.", 404);
      }

      // 4. Impedir recompra de livros já adquiridos
      const [userBooks, orderItems] = await Promise.all([
        tx.userBook.findMany({
          where: {
            userId: input.userId,
            bookId: { in: uniqueBookIds },
          },
          select: { bookId: true, purchased: true },
        }),
        tx.orderItem.findMany({
          where: {
            bookId: { in: uniqueBookIds },
            order: { userId: input.userId },
          },
          select: {
            bookId: true,
            order: { select: { status: true, paymentStatus: true } },
          },
        }),
      ]);
      const alreadyOwned = applyPurchaseHistory(
        userBooks,
        orderItems.map((item) => ({ bookId: item.bookId, ...item.order })),
      ).filter((userBook) => userBook.purchased);

      if (alreadyOwned.length > 0) {
        throw new OrderDomainError(
          "Já adquiriu um ou mais dos livros seleccionados na sua biblioteca.",
          400
        );
      }

      // 5. Cálculo de total exclusivamente no servidor
      const totalCents = books.reduce(
        (acc, b) => acc + Math.round(Number(b.price) * 100),
        0
      );
      const totalAmount = totalCents / 100;
      const isFreeOrder = totalCents === 0;
      const now = new Date();

      const orderStatus = isFreeOrder ? "COMPLETED" : "PENDING";
      const paymentStatus = isFreeOrder ? "PAID" : "PENDING";
      const paymentMethod = isFreeOrder
        ? "FREE"
        : input.paymentMethod?.trim() || "MANUAL_TRANSFER";

      const createdOrder = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId: input.userId,
          status: orderStatus,
          paymentStatus,
          paymentMethod,
          idempotencyKey: input.idempotencyKey || null,
          totalAmount,
          currency,
          paidAt: isFreeOrder ? now : null,
          completedAt: isFreeOrder ? now : null,
          items: {
            create: books.map((b) => ({
              bookId: b.id,
              bookTitle: b.title,
              unitPrice: Number(b.price),
            })),
          },
          statusHistory: {
            create: {
              previousOrderStatus: null,
              newOrderStatus: orderStatus,
              previousPaymentStatus: null,
              newPaymentStatus: paymentStatus,
              changedById: input.userId,
              reason: isFreeOrder
                ? "Aquisição gratuita concluída automaticamente"
                : "Pedido criado a aguardar confirmação de pagamento",
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: "asc" } },
        },
      });

      // 6. Disponibilizar na biblioteca APENAS quando pagamento já é PAID (pedido 100% gratuito)
      if (isFreeOrder) {
        for (const b of books) {
          await tx.userBook.upsert({
            where: {
              userId_bookId: { userId: input.userId, bookId: b.id },
            },
            update: {
              purchased: true,
              saved: true,
            },
            create: {
              userId: input.userId,
              bookId: b.id,
              purchased: true,
              saved: true,
              lastPageRead: 1,
            },
          });
        }
      }

      const activeAdmins = await tx.user.findMany({
        where: { role: "ADMIN", isActive: true },
        select: { id: true, email: true },
      });
      for (const admin of activeAdmins) {
        await createNotification(tx, buildOrderReceivedNotification(admin, {
          id: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          currency: createdOrder.currency,
          totalAmount: Number(createdOrder.totalAmount),
          status: createdOrder.status,
        }, dbUser.name));
      }

      // Pedidos gratuitos já são COMPLETED/PAID e ficam disponíveis na biblioteca nesta transacção.
      if (isFreeOrder) {
        const completedNotice = buildOrderStatusNotification({
          user: dbUser,
          order: { id: createdOrder.id, orderNumber: createdOrder.orderNumber },
          action: "CONFIRM_PAYMENT",
          orderStatus: createdOrder.status,
          paymentStatus: createdOrder.paymentStatus,
        });
        if (completedNotice) await createNotification(tx, completedNotice);
      }

      return { order: createdOrder, idempotent: false };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );

  if (!txResult.idempotent) {
    await logAudit({
      timestamp: new Date().toISOString(),
      action: "ORDER_CREATE",
      userId: input.userId,
      userEmail: input.userEmail,
      userName: input.userName,
      role: "USER",
      targetId: txResult.order.id,
      ip: input.clientInfo?.ip,
      device: input.clientInfo?.device,
      location: input.clientInfo?.location,
      userAgent: input.clientInfo?.userAgent,
      details: {
        orderNumber: txResult.order.orderNumber,
        totalAmount: Number(txResult.order.totalAmount),
        currency: txResult.order.currency,
        status: txResult.order.status,
        paymentStatus: txResult.order.paymentStatus,
        itemsCount: txResult.order.items.length,
      },
    });
  }

  return txResult;
}
