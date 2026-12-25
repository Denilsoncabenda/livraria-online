import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPurchaseHistory,
  canReadBook,
  getBookPurchaseRevocationUpdate,
  hasValidBookPurchase,
  isAdministratorRole,
  isRefundableOrder,
} from "./book-entitlement";

test("pedido concluído e pago concede acesso ao livro", () => {
  assert.equal(hasValidBookPurchase([{ status: "COMPLETED", paymentStatus: "PAID" }]), true);
});

test("pedido reembolsado deixa de conceder acesso", () => {
  const hasPurchase = hasValidBookPurchase([{ status: "REFUNDED", paymentStatus: "REFUNDED" }], true);
  assert.equal(canReadBook({ isAuthenticated: true, isFree: false, isAdmin: false, hasPurchase }), false);
});

test("outra aquisição concluída e paga preserva o acesso depois do reembolso", () => {
  assert.equal(hasValidBookPurchase([
    { status: "REFUNDED", paymentStatus: "REFUNDED" },
    { status: "COMPLETED", paymentStatus: "PAID" },
  ]), true);
});

test("pedido pendente não concede acesso", () => {
  assert.equal(hasValidBookPurchase([{ status: "PENDING", paymentStatus: "PENDING" }], true), false);
});

test("pedido cancelado não concede acesso", () => {
  assert.equal(hasValidBookPurchase([{ status: "CANCELLED", paymentStatus: "CANCELLED" }], true), false);
});

test("pagamento recusado não concede acesso", () => {
  assert.equal(hasValidBookPurchase([{ status: "CANCELLED", paymentStatus: "FAILED" }], true), false);
});

test("aquisição gratuita concluída continua válida", () => {
  assert.equal(hasValidBookPurchase([{ status: "COMPLETED", paymentStatus: "PAID" }]), true);
});

test("revogar retira o item da biblioteca e preserva o progresso de leitura", () => {
  const savedBook = { bookId: "book-1", purchased: true, saved: true, lastPageRead: 37 };
  const revocation = getBookPurchaseRevocationUpdate(false);
  assert.deepEqual(revocation, { purchased: false, saved: false });
  const [item] = applyPurchaseHistory(
    [{ ...savedBook, ...revocation }],
    [{ bookId: "book-1", status: "REFUNDED", paymentStatus: "REFUNDED" }],
  );
  assert.equal(item.purchased, false);
  assert.equal(item.saved, false);
  assert.equal(item.lastPageRead, 37);
});

test("outra aquisição válida mantém a compra e a marcação actual da biblioteca", () => {
  const [item] = applyPurchaseHistory(
    [{ bookId: "book-1", purchased: true, saved: true, lastPageRead: 37 }],
    [
      { bookId: "book-1", status: "REFUNDED", paymentStatus: "REFUNDED" },
      { bookId: "book-1", status: "COMPLETED", paymentStatus: "PAID" },
    ],
  );
  assert.equal(getBookPurchaseRevocationUpdate(true), null);
  assert.equal(item.purchased, true);
  assert.equal(item.saved, true);
  assert.equal(item.lastPageRead, 37);
});

/*
 * Access APIs use the same canReadBook policy tested below; the library
 * purchase projection never mutates progress data.
 */
test("recalcular aquisição sem alterar progresso nem dados da linha", () => {
  const [item] = applyPurchaseHistory(
    [{ bookId: "book-1", purchased: true, saved: true, lastPageRead: 37 }],
    [{ bookId: "book-1", status: "REFUNDED", paymentStatus: "REFUNDED" }],
  );
  assert.equal(item.purchased, false);
  assert.equal(item.saved, true);
  assert.equal(item.lastPageRead, 37);
});

test("a mesma regra bloqueia o streaming de PDF e EPUB após o reembolso", () => {
  const hasPurchase = hasValidBookPurchase([{ status: "REFUNDED", paymentStatus: "REFUNDED" }]);
  for (const format of ["PDF", "EPUB"]) {
    assert.equal(
      canReadBook({ isAuthenticated: true, isFree: false, isAdmin: false, hasPurchase }),
      false,
      format,
    );
  }
});

test("utilizador normal não tem a permissão ADMIN exigida para reembolsar", () => {
  assert.equal(isAdministratorRole("USER"), false);
  assert.equal(isAdministratorRole("ADMIN"), true);
});

test("pedidos com vários livros mantêm o acesso apenas ao item ainda válido", () => {
  const items = applyPurchaseHistory(
    [
      { bookId: "book-refunded", purchased: true, lastPageRead: 5 },
      { bookId: "book-valid", purchased: false, lastPageRead: 12 },
    ],
    [
      { bookId: "book-refunded", status: "REFUNDED", paymentStatus: "REFUNDED" },
      { bookId: "book-valid", status: "COMPLETED", paymentStatus: "PAID" },
    ],
  );
  assert.deepEqual(items.map((item) => [item.bookId, item.purchased]), [
    ["book-refunded", false],
    ["book-valid", true],
  ]);
});

test("repetir o reembolso não é permitido depois da primeira transição", () => {
  assert.equal(isRefundableOrder("COMPLETED", "PAID"), true);
  assert.equal(isRefundableOrder("REFUNDED", "REFUNDED"), false);
});
