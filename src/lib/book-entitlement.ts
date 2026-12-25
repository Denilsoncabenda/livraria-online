import { prisma } from "@/lib/prisma";

export interface PurchaseOrderState {
  status: string;
  paymentStatus: string;
}

export interface PurchaseOrderItemState extends PurchaseOrderState {
  bookId: string;
}

export interface UserBookPurchaseState {
  bookId: string;
  purchased: boolean;
}

export interface BookReaderIdentity {
  id?: string | null;
  role?: unknown;
}

/**
 * Order history is authoritative whenever it exists. The UserBook flag is only
 * a compatibility fallback for acquisitions created before order history.
 */
export function hasValidBookPurchase(
  orders: readonly PurchaseOrderState[],
  legacyPurchased = false,
): boolean {
  if (orders.some((order) => order.status === "COMPLETED" && order.paymentStatus === "PAID")) {
    return true;
  }

  return orders.length === 0 && legacyPurchased;
}

export function canReadBook({
  isAuthenticated,
  isFree,
  isAdmin,
  hasPurchase,
}: {
  isAuthenticated: boolean;
  isFree: boolean;
  isAdmin: boolean;
  hasPurchase: boolean;
}): boolean {
  return isAuthenticated && (isFree || isAdmin || hasPurchase);
}

export function isRefundableOrder(status: string, paymentStatus: string): boolean {
  return status === "COMPLETED" && paymentStatus === "PAID";
}

export function getBookPurchaseRevocationUpdate(hasOtherValidPurchase: boolean) {
  return hasOtherValidPurchase ? null : { purchased: false, saved: false };
}

export function isAdministratorRole(role: unknown): boolean {
  return role === "ADMIN";
}

/** Recalculates the cached UserBook flag without changing saved state or progress. */
export function applyPurchaseHistory<T extends UserBookPurchaseState>(
  userBooks: readonly T[],
  orderItems: readonly PurchaseOrderItemState[],
): Array<Omit<T, "purchased"> & UserBookPurchaseState> {
  const ordersByBook = new Map<string, PurchaseOrderState[]>();
  for (const item of orderItems) {
    const orders = ordersByBook.get(item.bookId) ?? [];
    orders.push(item);
    ordersByBook.set(item.bookId, orders);
  }

  return userBooks.map((userBook) => ({
    ...userBook,
    purchased: hasValidBookPurchase(
      ordersByBook.get(userBook.bookId) ?? [],
      userBook.purchased,
    ),
  }));
}

export async function getBookPurchaseHistory(userId: string, bookId: string) {
  return prisma.order.findMany({
    where: {
      userId,
      items: { some: { bookId } },
    },
    select: { status: true, paymentStatus: true },
  });
}

export async function hasUserBookPurchase(userId: string, bookId: string): Promise<boolean> {
  const [orders, userBook] = await Promise.all([
    getBookPurchaseHistory(userId, bookId),
    prisma.userBook.findUnique({
      where: { userId_bookId: { userId, bookId } },
      select: { purchased: true },
    }),
  ]);

  return hasValidBookPurchase(orders, Boolean(userBook?.purchased));
}

/** Applies the shared read policy to a verified server-side session identity. */
export async function canAuthenticatedUserReadBook(
  user: BookReaderIdentity | null | undefined,
  book: { id: string; price: unknown },
  purchaseLookup: (userId: string, bookId: string) => Promise<boolean> = hasUserBookPurchase,
): Promise<boolean> {
  if (!user?.id) return false;

  const isAdmin = isAdministratorRole(user.role);
  const isFree = Number(book.price) === 0;
  const hasPurchase = !isAdmin && !isFree
    ? await purchaseLookup(user.id, book.id)
    : false;

  return canReadBook({
    isAuthenticated: true,
    isFree,
    isAdmin,
    hasPurchase,
  });
}

export type BookReadAuthorization =
  | { authorized: true }
  | { authorized: false; status: 401 | 403 };

/** Server endpoint guard: unauthenticated requests fail before entitlement is considered. */
export async function authorizeBookRead(
  user: BookReaderIdentity | null | undefined,
  book: { id: string; price: unknown },
  purchaseLookup: (userId: string, bookId: string) => Promise<boolean> = hasUserBookPurchase,
): Promise<BookReadAuthorization> {
  if (!user?.id) return { authorized: false, status: 401 };
  if (!(await canAuthenticatedUserReadBook(user, book, purchaseLookup))) {
    return { authorized: false, status: 403 };
  }
  return { authorized: true };
}

/** A signed URL is an additional binding, never a substitute for a session. */
export function isBookAccessTokenBoundToUser(
  payload: { bookId: string; userId: string },
  bookId: string,
  userId: string,
): boolean {
  return payload.userId !== "guest" && payload.bookId === bookId && payload.userId === userId;
}

export async function applyUserBookPurchaseHistory<T extends UserBookPurchaseState>(
  userId: string,
  userBooks: readonly T[],
): Promise<Array<Omit<T, "purchased"> & UserBookPurchaseState>> {
  const bookIds = [...new Set(userBooks.map((userBook) => userBook.bookId))];
  if (bookIds.length === 0) return [];

  const orderItems = await prisma.orderItem.findMany({
    where: {
      bookId: { in: bookIds },
      order: { userId },
    },
    select: {
      bookId: true,
      order: { select: { status: true, paymentStatus: true } },
    },
  });

  return applyPurchaseHistory(
    userBooks,
    orderItems.map((item) => ({ bookId: item.bookId, ...item.order })),
  );
}
