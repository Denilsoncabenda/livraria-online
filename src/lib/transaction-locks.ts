import {
  Prisma,
  type OrderStatus,
  type PaymentStatus,
  type Role as UserRole,
} from "@prisma/client";

type LockQueryClient = Pick<Prisma.TransactionClient, "$queryRaw">;

export type LockedOrderUser = {
  id: string;
  role: UserRole;
  isActive: boolean;
  name: string;
  email: string;
};

export type LockedOrderState = {
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  paidAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  notes: string | null;
  userName: string;
  userEmail: string;
};

export type LockedAdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
};

export async function lockUserForOrderCreation(
  tx: LockQueryClient,
  userId: string
): Promise<LockedOrderUser | null> {
  const rows = await tx.$queryRaw<Array<Omit<LockedOrderUser, "isActive"> & { isActiveFlag: number }>>(
    Prisma.sql`SELECT id, role, CASE WHEN isActive = TRUE THEN 1 ELSE 0 END AS isActiveFlag, name, email FROM users WHERE id = ${userId} FOR UPDATE`
  );
  const row = rows[0];
  return row ? { ...row, isActive: Number(row.isActiveFlag) === 1 } : null;
}

export async function lockOrderAndUserForTransition(
  tx: LockQueryClient,
  orderId: string
): Promise<LockedOrderState | null> {
  // Lock the user first so create, transition, and refund operations use one lock order.
  const owners = await tx.$queryRaw<Array<{ userId: string }>>(
    Prisma.sql`SELECT userId FROM orders WHERE id = ${orderId}`
  );
  const userId = owners[0]?.userId;
  if (!userId) return null;

  const users = await tx.$queryRaw<Array<{ name: string; email: string }>>(
    Prisma.sql`SELECT name, email FROM users WHERE id = ${userId} FOR UPDATE`
  );
  const user = users[0];
  if (!user) return null;

  const orders = await tx.$queryRaw<Omit<LockedOrderState, "userName" | "userEmail">[]>(
    Prisma.sql`SELECT userId, status, paymentStatus, paymentReference, paidAt, completedAt, cancelledAt, notes FROM orders WHERE id = ${orderId} FOR UPDATE`
  );
  return orders[0] ? { ...orders[0], userName: user.name, userEmail: user.email } : null;
}

export async function lockAdminUserMutationMutex(tx: LockQueryClient): Promise<void> {
  await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM users ORDER BY id LIMIT 1 FOR UPDATE`
  );
}

export async function lockAdminUserForUpdate(
  tx: LockQueryClient,
  userId: string
): Promise<LockedAdminUser | null> {
  const rows = await tx.$queryRaw<Array<Omit<LockedAdminUser, "isActive"> & { isActiveFlag: number }>>(
    Prisma.sql`SELECT id, name, email, role, CASE WHEN isActive = TRUE THEN 1 ELSE 0 END AS isActiveFlag FROM users WHERE id = ${userId} FOR UPDATE`
  );
  const row = rows[0];
  return row ? { ...row, isActive: Number(row.isActiveFlag) === 1 } : null;
}

export async function lockActiveAdmins(tx: LockQueryClient): Promise<string[]> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM users WHERE role = 'ADMIN' AND isActive = TRUE FOR UPDATE`
  );
  return rows.map((row) => row.id);
}

export async function compareAndSetOrderState(
  tx: Pick<Prisma.TransactionClient, "order">,
  input: {
    id: string;
    expectedStatus: OrderStatus;
    expectedPaymentStatus: PaymentStatus;
    data: Prisma.OrderUpdateManyMutationInput;
  }
): Promise<boolean> {
  const result = await tx.order.updateMany({
    where: {
      id: input.id,
      status: input.expectedStatus,
      paymentStatus: input.expectedPaymentStatus,
    },
    data: input.data,
  });
  return result.count === 1;
}
