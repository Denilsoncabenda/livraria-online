import { DeliveryStatus, NotificationType, OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

const MAX_EMAIL_ATTEMPTS = 5;
const OUTBOX_BATCH_SIZE = 25;

export function getEmailRetryDelayMs(attempt: number): number {
  return Math.min(60 * 60 * 1000, 60 * 1000 * 2 ** Math.max(attempt - 1, 0));
}

export function getEmailRetryStatus(attempt: number): "PENDING" | "FAILED" {
  return attempt >= MAX_EMAIL_ATTEMPTS ? "FAILED" : "PENDING";
}

export interface CreateNotificationInput {
  userId: string;
  title?: string | null;
  message?: string | null;
  type: NotificationType;
  link?: string | null;
  eventKey: string;
  recipientEmail?: string | null;
  metadata?: Prisma.InputJsonValue;
  announcementId?: string;
}

type Recipient = { id: string; email: string };

export function notificationOwnerWhere(
  userId: string,
  options?: { id?: string; filter?: "all" | "unread" | "read"; unreadOnly?: boolean }
): Prisma.NotificationWhereInput {
  return {
    userId,
    ...(options?.id ? { id: options.id } : {}),
    ...(options?.unreadOnly || options?.filter === "unread" ? { isRead: false } : {}),
    ...(options?.filter === "read" ? { isRead: true } : {}),
  };
}

export function buildBookPublishedNotification(
  user: Recipient,
  book: { id: string; title: string; author: string }
): CreateNotificationInput {
  return {
    userId: user.id,
    type: "BOOK_PUBLISHED",
    title: `Novo livro: ${book.title}`,
    message: `${book.title}, de ${book.author}, já está disponível no catálogo.`,
    link: `/livro/${book.id}`,
    eventKey: `book:${book.id}:published`,
    recipientEmail: user.email,
    metadata: { bookId: book.id },
  };
}

export function buildOrderReceivedNotification(
  admin: Recipient,
  order: { id: string; orderNumber: string; currency: string; totalAmount: number; status: OrderStatus },
  customerName: string
): CreateNotificationInput {
  return {
    userId: admin.id,
    type: "ORDER_RECEIVED",
    title: `Novo pedido ${order.orderNumber}`,
    message: `${customerName} criou um pedido de ${order.currency} ${order.totalAmount.toFixed(2)}. Estado: ${order.status}.`,
    link: `/admin/pedidos?orderId=${encodeURIComponent(order.id)}`,
    eventKey: `order:${order.id}:received`,
    recipientEmail: admin.email,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
  };
}

export function buildOrderStatusNotification(input: {
  user: Recipient;
  order: { id: string; orderNumber: string };
  action: "CONFIRM_PAYMENT" | "REJECT_PAYMENT" | "CANCEL_ORDER" | "REFUND_ORDER";
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  reason?: string;
}): CreateNotificationInput | null {
  const { user, order, action, orderStatus, paymentStatus, reason } = input;
  const definitions = {
    CONFIRM_PAYMENT: orderStatus === "COMPLETED" && paymentStatus === "PAID"
      ? { suffix: "confirmed", type: "ORDER_CONFIRMED" as const, title: `Pedido ${order.orderNumber} confirmado`, message: "O pagamento foi confirmado e os livros já estão disponíveis na sua biblioteca.", link: "/biblioteca" }
      : null,
    REJECT_PAYMENT: orderStatus === "CANCELLED" && paymentStatus === "FAILED"
      ? { suffix: "rejected", type: "ORDER_REJECTED" as const, title: `Pedido ${order.orderNumber} rejeitado`, message: reason ? `O pedido foi rejeitado. Motivo: ${reason}` : "O pagamento do pedido foi rejeitado.", link: "/pedidos" }
      : null,
    CANCEL_ORDER: orderStatus === "CANCELLED" && paymentStatus === "CANCELLED"
      ? { suffix: "cancelled", type: "ORDER_CANCELLED" as const, title: `Pedido ${order.orderNumber} cancelado`, message: reason ? `O pedido foi cancelado. Motivo: ${reason}` : "O pedido foi cancelado pelo administrador.", link: "/pedidos" }
      : null,
    REFUND_ORDER: orderStatus === "REFUNDED" && paymentStatus === "REFUNDED"
      ? { suffix: "refunded", type: "REFUND_COMPLETED" as const, title: `Reembolso do pedido ${order.orderNumber} registado`, message: "A operação foi registada no sistema. A devolução do dinheiro não é automática e deve ser processada fora da plataforma.", link: "/pedidos" }
      : null,
  };
  const notice = definitions[action];
  if (!notice) return null;
  return {
    userId: user.id,
    type: notice.type,
    title: notice.title,
    message: notice.message,
    link: notice.link,
    eventKey: `order:${order.id}:${notice.suffix}`,
    recipientEmail: user.email,
    metadata: { orderId: order.id, orderNumber: order.orderNumber, reason: reason ?? null },
  };
}

export function buildAccountStatusNotification(user: Recipient, active: boolean, transitionAt: number): CreateNotificationInput {
  return {
    userId: user.id,
    type: active ? "ACCOUNT_REACTIVATED" : "ACCOUNT_DEACTIVATED",
    title: active ? "A sua conta foi reactivada" : "A sua conta foi desactivada",
    message: active
      ? "O acesso à Livraria Online foi restabelecido. Já pode voltar a iniciar sessão."
      : "O acesso à sua conta da Livraria Online foi desactivado. Contacte a administração para obter assistência.",
    link: "/",
    eventKey: `account:${user.id}:${active ? "reactivated" : "deactivated"}:${transitionAt}`,
    recipientEmail: user.email,
  };
}

export async function createNotification(
  tx: Prisma.TransactionClient,
  input: CreateNotificationInput
) {
  return tx.notification.upsert({
    where: { userId_eventKey: { userId: input.userId, eventKey: input.eventKey } },
    update: {},
    create: {
      userId: input.userId,
      title: input.title ?? null,
      message: input.message ?? null,
      type: input.type,
      link: input.link ?? null,
      eventKey: input.eventKey,
      metadata: input.metadata,
      announcementId: input.announcementId,
      ...(input.recipientEmail
        ? {
            emailDelivery: {
              create: {
                recipientEmail: input.recipientEmail,
                status: "PENDING",
              },
            },
          }
        : {}),
    },
  });
}

async function createNotificationsInBulk(tx: Prisma.TransactionClient, inputs: CreateNotificationInput[]) {
  const chunkSize = 250;
  for (let offset = 0; offset < inputs.length; offset += chunkSize) {
    const chunk = inputs.slice(offset, offset + chunkSize);
    await tx.notification.createMany({
      data: chunk.map((input) => ({
        id: randomUUID(),
        userId: input.userId,
        title: input.title ?? null,
        message: input.message ?? null,
        type: input.type,
        link: input.link ?? null,
        eventKey: input.eventKey,
        metadata: input.metadata,
        announcementId: input.announcementId ?? null,
      })),
      skipDuplicates: true,
    });

    const notifications = await tx.notification.findMany({
      where: { OR: chunk.map((input) => ({ userId: input.userId, eventKey: input.eventKey })) },
      select: { id: true, userId: true, eventKey: true },
    });
    const byEvent = new Map(notifications.map((row) => [`${row.userId}:${row.eventKey}`, row.id]));
    const deliveries = chunk.flatMap((input) => {
      if (!input.recipientEmail) return [];
      const notificationId = byEvent.get(`${input.userId}:${input.eventKey}`);
      return notificationId ? [{
        id: randomUUID(),
        notificationId,
        recipientEmail: input.recipientEmail,
        status: "PENDING" as const,
      }] : [];
    });
    if (deliveries.length) {
      await tx.notificationDelivery.createMany({ data: deliveries, skipDuplicates: true });
    }
  }
}

export async function notifyUserSafely(input: CreateNotificationInput): Promise<void> {
  try {
    await prisma.$transaction((tx) => createNotification(tx, input));
  } catch (error) {
    console.error("Não foi possível registar a notificação:", error);
  }
}

export async function notifyActiveUsers(
  build: (user: { id: string; email: string; name: string }) => CreateNotificationInput
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: { role: "USER", isActive: true },
        select: { id: true, email: true, name: true },
      });
      await createNotificationsInBulk(tx, users.map(build));
    });
  } catch (error) {
    console.error("Não foi possível registar as notificações do livro:", error);
  }
}

export async function createAnnouncementInTransaction(tx: Prisma.TransactionClient, input: {
  adminId: string;
  idempotencyKey: string;
  title: string;
  message: string;
  type: "INFO" | "WARNING" | "ANNOUNCEMENT";
  targetUserId?: string;
}) {
    const previous = await tx.notificationAnnouncement.findUnique({
      where: { adminId_idempotencyKey: { adminId: input.adminId, idempotencyKey: input.idempotencyKey } },
      include: { _count: { select: { notifications: true } } },
    });
    if (previous) {
      return { announcement: previous, recipientCount: previous._count.notifications, alreadyExists: true };
    }

    const users = input.targetUserId
      ? await tx.user.findMany({
          where: { id: input.targetUserId, role: "USER", isActive: true },
          select: { id: true, email: true },
        })
      : await tx.user.findMany({
          where: { role: "USER", isActive: true },
          select: { id: true, email: true },
        });

    if (input.targetUserId && users.length === 0) {
      throw new Error("O utilizador seleccionado não existe ou tem a conta desactivada.");
    }

    const announcement = await tx.notificationAnnouncement.create({
      data: {
        adminId: input.adminId,
        idempotencyKey: input.idempotencyKey,
        title: input.title,
        message: input.message,
        type: input.type,
        audienceType: input.targetUserId ? "SINGLE_USER" : "ALL_ACTIVE",
      },
    });

    await createNotificationsInBulk(tx, users.map((user) => ({
        userId: user.id,
        type: input.type,
        eventKey: `announcement:${announcement.id}`,
        announcementId: announcement.id,
        recipientEmail: user.email,
      })));
    return { announcement, recipientCount: users.length, alreadyExists: false };
}

export async function createAnnouncement(input: {
  adminId: string;
  idempotencyKey: string;
  title: string;
  message: string;
  type: "INFO" | "WARNING" | "ANNOUNCEMENT";
  targetUserId?: string;
}) {
  return prisma.$transaction((tx) => createAnnouncementInTransaction(tx, input));
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function emailTemplate(input: { title: string; message: string; link?: string | null }) {
  const baseUrl = process.env.NEXTAUTH_URL?.replace(/\/$/, "");
  const href = input.link && baseUrl ? `${baseUrl}${input.link}` : undefined;
  const safeTitle = escapeHtml(input.title);
  const safeMessage = escapeHtml(input.message).replace(/\n/g, "<br />");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f1e8;color:#333;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f1e8;padding:28px 12px"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #e2ddcc"><tr><td style="background:#1f4e79;color:#f5f1e8;padding:22px 28px;font-size:20px;font-weight:bold">Livraria Online</td></tr><tr><td style="padding:28px"><h1 style="font-family:Georgia,serif;color:#1f4e79;font-size:24px;margin:0 0 16px">${safeTitle}</h1><p style="font-size:16px;line-height:1.6;margin:0">${safeMessage}</p>${href ? `<p style="margin:24px 0 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#1f4e79;color:#fff;text-decoration:none;padding:12px 18px;border-radius:4px">Consultar na livraria</a></p>` : ""}</td></tr><tr><td style="border-top:1px solid #e2ddcc;padding:16px 28px;color:#6b6b62;font-size:12px">Esta mensagem foi enviada pela Livraria Online.</td></tr></table></td></tr></table></body></html>`;
  const text = `${input.title}\n\n${input.message}${href ? `\n\nConsultar: ${href}` : ""}\n\nLivraria Online`;
  return { html, text };
}

function deliveryContent(delivery: {
  notification: {
    title: string | null;
    message: string | null;
    link: string | null;
    announcement: { title: string; message: string } | null;
  };
}) {
  return {
    title: delivery.notification.title ?? delivery.notification.announcement?.title ?? "Notificação da Livraria Online",
    message: delivery.notification.message ?? delivery.notification.announcement?.message ?? "Tem uma nova notificação na sua conta.",
    link: delivery.notification.link,
  };
}

export async function processEmailOutbox(options?: { limit?: number; deliveryId?: string }) {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
  await prisma.notificationDelivery.updateMany({
    where: { status: "PROCESSING", updatedAt: { lt: staleBefore }, attempts: { lt: MAX_EMAIL_ATTEMPTS } },
    data: { status: "PENDING", errorMessage: "Envio retomado após interrupção do processador." },
  });
  await prisma.notificationDelivery.updateMany({
    where: { status: "PROCESSING", updatedAt: { lt: staleBefore }, attempts: { gte: MAX_EMAIL_ATTEMPTS } },
    data: { status: "FAILED", errorMessage: "Limite de tentativas atingido após interrupção do processador." },
  });

  const deliveries = await prisma.notificationDelivery.findMany({
    where: {
      ...(options?.deliveryId ? { id: options.deliveryId } : {}),
      status: "PENDING",
      nextAttemptAt: { lte: new Date() },
    },
    orderBy: { createdAt: "asc" },
    take: Math.min(Math.max(options?.limit ?? OUTBOX_BATCH_SIZE, 1), OUTBOX_BATCH_SIZE),
    include: {
      notification: {
        include: { announcement: true },
      },
    },
  });

  const result = { processed: 0, sent: 0, failed: 0, skipped: 0 };
  for (const delivery of deliveries) {
    const claimed = await prisma.notificationDelivery.updateMany({
      where: { id: delivery.id, status: "PENDING" },
      data: { status: "PROCESSING", attempts: { increment: 1 }, lastAttemptAt: new Date() },
    });
    if (claimed.count !== 1) {
      result.skipped += 1;
      continue;
    }

    result.processed += 1;
    const attempt = delivery.attempts + 1;
    try {
      const content = deliveryContent(delivery);
      const template = emailTemplate(content);
      const sent = await sendEmail({
        to: delivery.recipientEmail,
        subject: content.title,
        ...template,
        idempotencyKey: `notification-delivery-${delivery.id}`,
      });
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "SENT",
          sentAt: new Date(),
          errorMessage: null,
          providerMessageId: sent.id,
        },
      });
      result.sent += 1;
    } catch (error) {
      const terminal = getEmailRetryStatus(attempt) === "FAILED";
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: getEmailRetryStatus(attempt),
          nextAttemptAt: new Date(Date.now() + getEmailRetryDelayMs(attempt)),
          errorMessage: error instanceof Error ? error.message.slice(0, 2000) : "Falha de envio desconhecida.",
        },
      });
      result.failed += 1;
    }
  }
  return result;
}

export async function retryEmailDelivery(deliveryId: string) {
  const existing = await prisma.notificationDelivery.findUnique({ where: { id: deliveryId } });
  if (!existing) return null;
  if (existing.status !== "FAILED") return existing;
  await prisma.notificationDelivery.update({
    where: { id: deliveryId },
    data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), errorMessage: null },
  });
  await processEmailOutbox({ limit: 1, deliveryId });
  return prisma.notificationDelivery.findUnique({ where: { id: deliveryId } });
}

export const notificationTypeLabels: Record<NotificationType, string> = {
  BOOK_PUBLISHED: "Novo livro",
  ORDER_RECEIVED: "Novo pedido",
  ORDER_CONFIRMED: "Pedido confirmado",
  ORDER_REJECTED: "Pedido rejeitado",
  ORDER_CANCELLED: "Pedido cancelado",
  REFUND_COMPLETED: "Reembolso registado",
  ACCOUNT_DEACTIVATED: "Conta desactivada",
  ACCOUNT_REACTIVATED: "Conta reactivada",
  INFO: "Informação",
  WARNING: "Aviso",
  ANNOUNCEMENT: "Anúncio",
};

export function createEventKey(event: string): string {
  return `${event}:${randomUUID()}`;
}

export type DeliveryStatusValue = DeliveryStatus;
