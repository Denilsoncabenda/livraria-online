import assert from "node:assert/strict";
import test from "node:test";
import { canViewBookCatalog, publicBookSelect } from "./book-catalog";

test("catálogo fechado exige sessão e catálogo público permite visitante", () => {
  assert.equal(canViewBookCatalog(false, false), false);
  assert.equal(canViewBookCatalog(true, false), true);
  assert.equal(canViewBookCatalog(false, true), true);
});

test("projecção pública nunca selecciona URL do ficheiro original", () => {
  assert.equal("fileUrl" in publicBookSelect, false);
  assert.equal("coverUrl" in publicBookSelect, true);
});
