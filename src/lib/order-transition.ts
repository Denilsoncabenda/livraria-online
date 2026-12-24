import type { AuditAction } from "./audit-log";
import { isRefundableOrder } from "./book-entitlement";

export type AdminOrderAction =
  | "CONFIRM_PAYMENT"
  | "REJECT_PAYMENT"
  | "CANCEL_ORDER"
  | "REFUND_ORDER";

export class InvalidOrderTransitionError extends Error {
  readonly status = 400;
}

export function resolveAdminOrderTransition(input: {
  action: AdminOrderAction;
  status: string;
  paymentStatus: string;
  paymentReference: string | null;
  paidAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  now: Date;
}): {
  status: "PENDING" | "COMPLETED" | "CANCELLED" | "REFUNDED";
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";
  paymentReference: string | null;
  paidAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  auditAction: AuditAction;
} {
  if (input.action === "CONFIRM_PAYMENT") {
    if (input.status !== "PENDING" || input.paymentStatus !== "PENDING") {
      throw new InvalidOrderTransitionError(
        "Apenas pedidos pendentes podem ter o pagamento confirmado."
      );
    }
    return {
      status: "COMPLETED",
      paymentStatus: "PAID",
      paymentReference: input.paymentReference,
      paidAt: input.now,
      completedAt: input.now,
      cancelledAt: input.cancelledAt,
      auditAction: "ORDER_PAYMENT_CONFIRMED",
    };
  }

  if (input.action === "REJECT_PAYMENT") {
    if (input.status !== "PENDING" || input.paymentStatus !== "PENDING") {
      throw new InvalidOrderTransitionError(
        "Apenas pedidos com pagamento pendente podem ser recusados."
      );
    }
    return {
      status: "CANCELLED",
      paymentStatus: "FAILED",
      paymentReference: input.paymentReference,
      paidAt: input.paidAt,
      completedAt: input.completedAt,
      cancelledAt: input.now,
      auditAction: "ORDER_PAYMENT_REJECTED",
    };
  }

  if (input.action === "CANCEL_ORDER") {
    if (input.status !== "PENDING") {
      throw new InvalidOrderTransitionError("Apenas pedidos pendentes podem ser cancelados.");
    }
    return {
      status: "CANCELLED",
      paymentStatus: "CANCELLED",
      paymentReference: input.paymentReference,
      paidAt: input.paidAt,
      completedAt: input.completedAt,
      cancelledAt: input.now,
      auditAction: "ORDER_CANCELLED",
    };
  }

  if (!isRefundableOrder(input.status, input.paymentStatus)) {
    throw new InvalidOrderTransitionError(
      "Apenas pedidos pagos e concluídos podem ser reembolsados."
    );
  }
  return {
    status: "REFUNDED",
    paymentStatus: "REFUNDED",
    paymentReference: input.paymentReference,
    paidAt: input.paidAt,
    completedAt: input.completedAt,
    cancelledAt: input.cancelledAt,
    auditAction: "ORDER_REFUNDED",
  };
}
