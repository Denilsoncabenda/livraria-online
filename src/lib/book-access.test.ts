import assert from "node:assert/strict";
import test from "node:test";
import { canReadBook } from "./book-entitlement";

test("leitura e download permitem livros gratuitos, compras válidas e administradores", () => {
  const scenarios = [
    { isFree: true, isAdmin: false, hasPurchase: false, expected: true },
    { isFree: false, isAdmin: false, hasPurchase: true, expected: true },
    { isFree: false, isAdmin: true, hasPurchase: false, expected: true },
    { isFree: false, isAdmin: false, hasPurchase: false, expected: false },
  ];
  for (const scenario of scenarios) {
    // Both /stream and /download call this same server-side policy.
    assert.equal(canReadBook(scenario), scenario.expected);
  }
});
