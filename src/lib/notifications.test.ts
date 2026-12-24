import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  buildAccountStatusNotification,
  buildBookPublishedNotification,
  buildOrderReceivedNotification,
  buildOrderStatusNotification,
  createAnnouncementInTransaction,
  createNotification,
  getEmailRetryDelayMs,
  getEmailRetryStatus,
  notificationOwnerWhere,
} from "@/lib/notifications";

test("livro publicado prepara aviso interno e e-mail com link do catálogo", () => {
  const notice = buildBookPublishedNotification({ id: "user-1", email: "leitor@example.test" }, { id: "book-1", title: "Livro novo", author: "Autora" });
  assert.equal(notice.type, "BOOK_PUBLISHED");
  assert.equal(notice.link, "/livro/book-1");
  assert.equal(notice.recipientEmail, "leitor@example.test");
  assert.match(notice.message ?? "", /Livro novo/);
});

test("pedido novo identifica pedido, utilizador, valor e estado para os administradores", () => {
  const notice = buildOrderReceivedNotification(
    { id: "admin-1", email: "admin@example.test" },
    { id: "order-1", orderNumber: "ORD-1", currency: "Kz", totalAmount: 1250, status: "PENDING" },
    "Leitor Exemplo"
  );
  assert.equal(notice.type, "ORDER_RECEIVED");
  assert.equal(notice.link, "/admin/pedidos?orderId=order-1");
  assert.match(notice.message ?? "", /Leitor Exemplo/);
  assert.match(notice.message ?? "", /1250\.00/);
  assert.equal((notice.metadata as Record<string, unknown>).orderId, "order-1");
});

test("pedido confirmado só gera aviso quando pagamento e pedido estão concluídos", () => {
  const base = {
    user: { id: "user-1", email: "leitor@example.test" },
    order: { id: "order-1", orderNumber: "ORD-1" },
    action: "CONFIRM_PAYMENT" as const,
    orderStatus: "COMPLETED" as const,
    paymentStatus: "PAID" as const,
  };
  assert.equal(buildOrderStatusNotification(base)?.type, "ORDER_CONFIRMED");
  assert.equal(buildOrderStatusNotification({ ...base, paymentStatus: "PENDING" }), null);
  assert.equal(buildOrderStatusNotification({ ...base, orderStatus: "PENDING" }), null);
});

test("rejeição, cancelamento e reembolso usam os estados comerciais correspondentes", () => {
  const user = { id: "user-1", email: "leitor@example.test" };
  const order = { id: "order-2", orderNumber: "ORD-2" };
  const rejected = buildOrderStatusNotification({ user, order, action: "REJECT_PAYMENT", orderStatus: "CANCELLED", paymentStatus: "FAILED", reason: "Referência inválida" });
  const cancelled = buildOrderStatusNotification({ user, order, action: "CANCEL_ORDER", orderStatus: "CANCELLED", paymentStatus: "CANCELLED" });
  const refunded = buildOrderStatusNotification({ user, order, action: "REFUND_ORDER", orderStatus: "REFUNDED", paymentStatus: "REFUNDED" });
  assert.equal(rejected?.type, "ORDER_REJECTED");
  assert.match(rejected?.message ?? "", /Referência inválida/);
  assert.equal(cancelled?.type, "ORDER_CANCELLED");
  assert.equal(refunded?.type, "REFUND_COMPLETED");
  assert.match(refunded?.message ?? "", /devolução do dinheiro não é automática/);
  assert.equal(buildOrderStatusNotification({ user, order, action: "REFUND_ORDER", orderStatus: "COMPLETED", paymentStatus: "PAID" }), null);
});

test("desactivação e reactivação da conta preparam notificações idempotentes por transição", () => {
  const user = { id: "user-2", email: "conta@example.test" };
  const disabled = buildAccountStatusNotification(user, false, 10);
  const enabled = buildAccountStatusNotification(user, true, 11);
  assert.equal(disabled.type, "ACCOUNT_DEACTIVATED");
  assert.equal(enabled.type, "ACCOUNT_REACTIVATED");
  assert.notEqual(disabled.eventKey, enabled.eventKey);
  assert.equal(disabled.recipientEmail, user.email);
});

test("upsert idempotente guarda uma notificação e uma entrega PENDING por evento", async () => {
  const rows = new Map<string, any>();
  let createCount = 0;
  const tx = {
    notification: {
      upsert: async (args: any) => {
        const key = `${args.where.userId_eventKey.userId}:${args.where.userId_eventKey.eventKey}`;
        if (rows.has(key)) return rows.get(key);
        createCount += 1;
        const saved = { id: `notification-${createCount}`, ...args.create };
        rows.set(key, saved);
        return saved;
      },
    },
  } as unknown as Prisma.TransactionClient;
  const input = buildBookPublishedNotification({ id: "user-1", email: "leitor@example.test" }, { id: "book-1", title: "Livro novo", author: "Autora" });
  const first = await createNotification(tx, input);
  const second = await createNotification(tx, input);
  assert.equal(createCount, 1);
  assert.equal(first.id, second.id);
  const created = first as unknown as { emailDelivery: { create: { status: string; recipientEmail: string } } };
  assert.equal(created.emailDelivery.create.status, "PENDING");
  assert.equal(created.emailDelivery.create.recipientEmail, "leitor@example.test");
});

function announcementTx(users: Array<{ id: string; email: string; role: string; isActive: boolean }>, previous?: any) {
  const notificationRows: any[] = [];
  const deliveryRows: any[] = [];
  const writes = { announcements: 0, notifications: 0, deliveries: 0, lastUserWhere: null as any };
  const tx = {
    notificationAnnouncement: {
      findUnique: async () => previous ?? null,
      create: async ({ data }: any) => { writes.announcements += 1; return { id: "announcement-1", ...data }; },
    },
    user: {
      findMany: async ({ where }: any) => {
        writes.lastUserWhere = where;
        return users.filter((user) => user.role === where.role && user.isActive === where.isActive && (!where.id || user.id === where.id));
      },
    },
    notification: {
      createMany: async ({ data }: any) => { writes.notifications += data.length; notificationRows.push(...data); return { count: data.length }; },
      findMany: async ({ where }: any) => notificationRows.filter((row) => where.OR.some((entry: any) => entry.userId === row.userId && entry.eventKey === row.eventKey)),
    },
    notificationDelivery: {
      createMany: async ({ data }: any) => { writes.deliveries += data.length; deliveryRows.push(...data); return { count: data.length }; },
    },
  } as unknown as Prisma.TransactionClient;
  return { tx, writes, notificationRows, deliveryRows };
}

test("comunicado geral cria uma notificação e entrega individual só para utilizadores activos", async () => {
  const fake = announcementTx([
    { id: "user-1", email: "one@example.test", role: "USER", isActive: true },
    { id: "user-2", email: "two@example.test", role: "USER", isActive: true },
    { id: "disabled", email: "off@example.test", role: "USER", isActive: false },
    { id: "admin", email: "admin@example.test", role: "ADMIN", isActive: true },
  ]);
  const result = await createAnnouncementInTransaction(fake.tx, {
    adminId: "admin", idempotencyKey: "request-1", title: "Aviso", message: "Mensagem de teste.", type: "WARNING",
  });
  assert.equal(result.recipientCount, 2);
  assert.equal(result.alreadyExists, false);
  assert.equal(fake.writes.lastUserWhere.role, "USER");
  assert.equal(fake.writes.lastUserWhere.isActive, true);
  assert.equal(fake.writes.notifications, 2);
  assert.equal(fake.writes.deliveries, 2);
  assert.deepEqual(fake.deliveryRows.map((delivery) => delivery.recipientEmail).sort(), ["one@example.test", "two@example.test"]);
});

test("comunicado individual valida o utilizador activo e cria apenas a entrega escolhida", async () => {
  const fake = announcementTx([
    { id: "user-1", email: "one@example.test", role: "USER", isActive: true },
    { id: "disabled", email: "off@example.test", role: "USER", isActive: false },
  ]);
  const result = await createAnnouncementInTransaction(fake.tx, {
    adminId: "admin", idempotencyKey: "request-2", title: "Aviso pessoal", message: "Mensagem dirigida.", type: "INFO", targetUserId: "user-1",
  });
  assert.equal(result.recipientCount, 1);
  assert.equal(result.announcement.audienceType, "SINGLE_USER");
  assert.deepEqual(fake.writes.lastUserWhere, { id: "user-1", role: "USER", isActive: true });
  assert.equal(fake.deliveryRows[0].recipientEmail, "one@example.test");
  const inactive = announcementTx([{ id: "disabled", email: "off@example.test", role: "USER", isActive: false }]);
  await assert.rejects(createAnnouncementInTransaction(inactive.tx, {
    adminId: "admin", idempotencyKey: "request-disabled", title: "Aviso pessoal", message: "Mensagem dirigida.", type: "INFO", targetUserId: "disabled",
  }), /desactivada/);
});

test("repetir a mesma chave de comunicado devolve o registo existente sem novo envio", async () => {
  const existing = { id: "announcement-existing", _count: { notifications: 4 } };
  const fake = announcementTx([], existing);
  const result = await createAnnouncementInTransaction(fake.tx, {
    adminId: "admin", idempotencyKey: "request-3", title: "Aviso", message: "Mensagem.", type: "INFO",
  });
  assert.equal(result.announcement.id, existing.id);
  assert.equal(result.recipientCount, 4);
  assert.equal(result.alreadyExists, true);
  assert.equal(fake.writes.notifications, 0);
});

test("consultas e actualizações de leitura mantêm o escopo no utilizador da sessão", () => {
  assert.deepEqual(notificationOwnerWhere("user-1", { id: "notification-1" }), { userId: "user-1", id: "notification-1" });
  assert.deepEqual(notificationOwnerWhere("user-1", { unreadOnly: true }), { userId: "user-1", isRead: false });
  assert.deepEqual(notificationOwnerWhere("user-1", { filter: "read" }), { userId: "user-1", isRead: true });
});

test("tentativas de e-mail usam atraso progressivo e terminam após cinco falhas", () => {
  assert.equal(getEmailRetryDelayMs(1), 60_000);
  assert.equal(getEmailRetryDelayMs(2), 120_000);
  assert.equal(getEmailRetryDelayMs(5), 16 * 60 * 1000);
  assert.equal(getEmailRetryDelayMs(12), 60 * 60 * 1000);
  assert.equal(getEmailRetryStatus(1), "PENDING");
  assert.equal(getEmailRetryStatus(4), "PENDING");
  assert.equal(getEmailRetryStatus(5), "FAILED");
});
