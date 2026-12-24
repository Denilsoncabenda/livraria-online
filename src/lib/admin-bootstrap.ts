import type { PrismaClient, Role } from "@prisma/client";
import { FIRST_ADMIN_BOOTSTRAP_KEY } from "./installation-mode";

export { FIRST_ADMIN_BOOTSTRAP_KEY } from "./installation-mode";

export const FIRST_ADMIN_BOOTSTRAP_CONFIRMATION = "CREATE_FIRST_ADMIN";
export const FIRST_ADMIN_APPLICATION_TABLE_COUNT = 11;

export function isPublicAdminRegistrationEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function isFirstAdminBootstrapConfirmed(value: string | undefined): boolean {
  return value === FIRST_ADMIN_BOOTSTRAP_CONFIRMATION;
}

export function canCreateFirstAdmin(userCount: number): boolean {
  return Number.isSafeInteger(userCount) && userCount === 0;
}

export type FirstAdminData = {
  name: string;
  email: string;
  password: string;
};

export type FirstAdminUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
};

export type FirstAdminResult =
  | { status: "created"; user: FirstAdminUser }
  | { status: "database-not-empty" }
  | { status: "already-initialized" };

/** Transaction operations needed by the adapter-neutral bootstrap policy. */
export type FirstAdminTransaction = {
  hasBootstrapMarker(): Promise<boolean>;
  countApplicationTables(): Promise<readonly number[]>;
  claimBootstrap(): Promise<void>;
  createAdmin(data: FirstAdminData): Promise<FirstAdminUser>;
};

/** A transaction boundary whose callback is committed only when it resolves. */
export type FirstAdminDatabase = {
  transaction<T>(work: (tx: FirstAdminTransaction) => Promise<T>): Promise<T>;
};

/** Signals a duplicate bootstrap marker so callers can return a safe refusal. */
export class FirstAdminAlreadyClaimedError extends Error {
  constructor() {
    super("The first administrator bootstrap was already claimed.");
    this.name = "FirstAdminAlreadyClaimedError";
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function isTransactionConflictError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2034"
  );
}

/**
 * Creates one admin only when all 11 application tables are empty. The
 * database adapter must commit the marker and user together, or roll both back.
 */
export async function provisionFirstAdmin(
  database: FirstAdminDatabase,
  data: FirstAdminData,
): Promise<FirstAdminResult> {
  try {
    return await database.transaction(async (tx) => {
      if (await tx.hasBootstrapMarker()) {
        return { status: "already-initialized" };
      }

      const counts = await tx.countApplicationTables();
      if (
        counts.length !== FIRST_ADMIN_APPLICATION_TABLE_COUNT ||
        counts.some((count) => !Number.isSafeInteger(count) || count < 0)
      ) {
        throw new Error("The bootstrap could not verify every application table.");
      }
      if (counts.some((count) => count !== 0)) {
        return { status: "database-not-empty" };
      }

      // The primary-key insert is the concurrency gate. It stays in this
      // transaction with the user row and is rolled back if user creation fails.
      await tx.claimBootstrap();
      const user = await tx.createAdmin(data);
      return { status: "created", user };
    });
  } catch (error) {
    if (error instanceof FirstAdminAlreadyClaimedError) {
      return { status: "already-initialized" };
    }
    throw error;
  }
}

/** Creates one admin only when every application table is empty. */
export async function createFirstAdmin(
  prisma: PrismaClient,
  data: FirstAdminData,
): Promise<FirstAdminResult> {
  const database: FirstAdminDatabase = {
    transaction: (work) =>
      prisma.$transaction((tx) =>
        work({
          hasBootstrapMarker: async () =>
            (await tx.installationBootstrap.findUnique({
              where: { key: FIRST_ADMIN_BOOTSTRAP_KEY },
              select: { key: true },
            })) !== null,
          countApplicationTables: async () =>
            Promise.all([
              tx.user.count(),
              tx.book.count(),
              tx.userBook.count(),
              tx.systemSetting.count(),
              tx.auditLog.count(),
              tx.order.count(),
              tx.orderItem.count(),
              tx.orderStatusHistory.count(),
              tx.notificationAnnouncement.count(),
              tx.notification.count(),
              tx.notificationDelivery.count(),
            ]),
          claimBootstrap: async () => {
            try {
              await tx.installationBootstrap.create({
                data: { key: FIRST_ADMIN_BOOTSTRAP_KEY },
                select: { key: true },
              });
            } catch (error) {
              // Only this insert can represent the bootstrap marker conflict.
              // Throwing makes Prisma roll back before the outer catch handles it.
              if (isUniqueConstraintError(error)) {
                throw new FirstAdminAlreadyClaimedError();
              }
              throw error;
            }
          },
          createAdmin: (adminData) =>
            tx.user.create({
              data: {
                name: adminData.name,
                email: adminData.email,
                password: adminData.password,
                role: "ADMIN",
              },
              select: { id: true, name: true, email: true, role: true, createdAt: true },
            }),
        }),
        { maxWait: 10_000, timeout: 30_000 },
      ),
  };

  try {
    return await provisionFirstAdmin(database, data);
  } catch (error) {
    // TiDB can defer unique-index checks until commit. In that case Prisma may
    // report the duplicate after the callback has finished, so inspect the
    // committed marker outside the rolled-back transaction before returning.
    if (isUniqueConstraintError(error) || isTransactionConflictError(error)) {
      try {
        const marker = await prisma.installationBootstrap.findUnique({
          where: { key: FIRST_ADMIN_BOOTSTRAP_KEY },
          select: { key: true },
        });
        if (marker) return { status: "already-initialized" };
      } catch {
        // Preserve the original transaction error if the readback also fails.
      }
    }
    throw error;
  }
}
