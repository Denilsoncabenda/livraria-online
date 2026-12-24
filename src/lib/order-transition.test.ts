import assert from "node:assert/strict";
import test from "node:test";
import { resolveAdminOrderTransition, InvalidOrderTransitionError } from "./order-transition";

const now = new Date("2026-12-24T12:00:00Z");
const pendingOrder = {
  status: "PENDING",
  paymentStatus: "PENDING",
  paymentReference: null,
  paidAt: null,
  completedAt: null,
  cancelledAt: null,
  now,
};

test("confirmar pagamento conclui o pedido e grava as datas de pagamento", () => {
  const result = resolveAdminOrderTransition({
    ...pendingOrder,
    action: "CONFIRM_PAYMENT",
    paymentReference: "REF-1",
  });
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.paymentStatus, "PAID");
  assert.equal(result.paymentReference, "REF-1");
  assert.equal(result.paidAt, now);
  assert.equal(result.completedAt, now);
  assert.equal(result.auditAction, "ORDER_PAYMENT_CONFIRMED");
});

test("recusar pagamento cancela o pedido como FAILED", () => {
  const result = resolveAdminOrderTransition({ ...pendingOrder, action: "REJECT_PAYMENT" });
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.paymentStatus, "FAILED");
  assert.equal(result.cancelledAt, now);
  assert.equal(result.auditAction, "ORDER_PAYMENT_REJECTED");
});

test("cancelar pedido pendente mantém a transição CANCELLED", () => {
  const result = resolveAdminOrderTransition({ ...pendingOrder, action: "CANCEL_ORDER" });
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.paymentStatus, "CANCELLED");
  assert.equal(result.auditAction, "ORDER_CANCELLED");
});

test("reembolsar pedido pago concluído marca ambos os estados como REFUNDED", () => {
  const result = resolveAdminOrderTransition({
    ...pendingOrder,
    action: "REFUND_ORDER",
    status: "COMPLETED",
    paymentStatus: "PAID",
    paidAt: now,
    completedAt: now,
  });
  assert.equal(result.status, "REFUNDED");
  assert.equal(result.paymentStatus, "REFUNDED");
  assert.equal(result.auditAction, "ORDER_REFUNDED");
});

test("não permite confirmar nem reembolsar duas vezes", () => {
  assert.throws(
    () => resolveAdminOrderTransition({ ...pendingOrder, action: "CONFIRM_PAYMENT", status: "COMPLETED", paymentStatus: "PAID" }),
    InvalidOrderTransitionError
  );
  assert.throws(
    () => resolveAdminOrderTransition({ ...pendingOrder, action: "REFUND_ORDER", status: "REFUNDED", paymentStatus: "REFUNDED" }),
    InvalidOrderTransitionError
  );
});
