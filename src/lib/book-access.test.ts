import assert from "node:assert/strict";
import test from "node:test";
import {
  authorizeBookRead,
  canAuthenticatedUserReadBook,
  canReadBook,
  isBookAccessTokenBoundToUser,
} from "./book-entitlement";

const freeBook = { id: "book-free", price: 0 };
const paidBook = { id: "book-paid", price: 1000 };

test("a sessão é obrigatória mesmo para um livro gratuito", async () => {
  assert.equal(await canAuthenticatedUserReadBook(null, freeBook), false);
  assert.equal(await canAuthenticatedUserReadBook(undefined, paidBook), false);
  assert.equal(
    canReadBook({ isAuthenticated: false, isFree: true, isAdmin: false, hasPurchase: false }),
    false,
  );
  assert.deepEqual(await authorizeBookRead(null, freeBook), { authorized: false, status: 401 });
  assert.deepEqual(await authorizeBookRead(null, paidBook), { authorized: false, status: 401 });
});

test("USER autenticado lê livros gratuitos e não lê livros pagos sem aquisição", async () => {
  const noPurchase = async () => false;
  assert.equal(
    await canAuthenticatedUserReadBook({ id: "user-1", role: "USER" }, freeBook, noPurchase),
    true,
  );
  assert.equal(
    await canAuthenticatedUserReadBook({ id: "user-1", role: "USER" }, paidBook, noPurchase),
    false,
  );
});

test("USER autenticado lê livro pago com aquisição válida", async () => {
  let checkedUserId = "";
  let checkedBookId = "";
  const hasPurchase = async (userId: string, bookId: string) => {
    checkedUserId = userId;
    checkedBookId = bookId;
    return true;
  };

  assert.equal(
    await canAuthenticatedUserReadBook({ id: "user-1", role: "USER" }, paidBook, hasPurchase),
    true,
  );
  assert.equal(checkedUserId, "user-1");
  assert.equal(checkedBookId, "book-paid");
  assert.deepEqual(
    await authorizeBookRead({ id: "user-1", role: "USER" }, paidBook, hasPurchase),
    { authorized: true },
  );
});

test("USER autenticado sem aquisição recebe decisão de acesso negado para livro pago", async () => {
  assert.deepEqual(
    await authorizeBookRead({ id: "user-1", role: "USER" }, paidBook, async () => false),
    { authorized: false, status: 403 },
  );
});

test("ADMIN autenticado lê livros gratuitos e pagos sem aquisição", async () => {
  const noPurchase = async () => false;
  const admin = { id: "admin-1", role: "ADMIN" };
  assert.equal(await canAuthenticatedUserReadBook(admin, freeBook, noPurchase), true);
  assert.equal(await canAuthenticatedUserReadBook(admin, paidBook, noPurchase), true);
});

test("tokens de leitura têm de corresponder ao utilizador autenticado e ao livro", () => {
  const payload = { userId: "user-1", bookId: "book-paid" };
  assert.equal(isBookAccessTokenBoundToUser(payload, "book-paid", "user-1"), true);
  assert.equal(isBookAccessTokenBoundToUser(payload, "book-other", "user-1"), false);
  assert.equal(isBookAccessTokenBoundToUser(payload, "book-paid", "user-2"), false);
  assert.equal(
    isBookAccessTokenBoundToUser({ userId: "guest", bookId: "book-free" }, "book-free", "user-1"),
    false,
  );
});
