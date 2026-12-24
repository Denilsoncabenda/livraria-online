import assert from "node:assert/strict";
import test from "node:test";
import { getBlobUploadPolicy } from "./blob-upload-policy";

test("PDF e EPUB recebem tokens privados com limite de 50 MB", () => {
  for (const extension of ["pdf", "epub"]) {
    const policy = getBlobUploadPolicy("book", `books/id-file.${extension}`);
    assert.equal(policy?.access, "private");
    assert.equal(policy?.maximumSizeInBytes, 50 * 1024 * 1024);
    assert.deepEqual(policy?.allowedContentTypes, ["application/pdf", "application/epub+zip"]);
  }
});

test("capas recebem tokens públicos limitados a MIME de imagem e 5 MB", () => {
  const policy = getBlobUploadPolicy("cover", "covers/id-image.webp");
  assert.equal(policy?.access, "public");
  assert.equal(policy?.maximumSizeInBytes, 5 * 1024 * 1024);
  assert.deepEqual(policy?.allowedContentTypes, ["image/jpeg", "image/png", "image/webp"]);
});

test("rejeita extensão inválida, tipo/prefixo trocado e tentativa de traversal", () => {
  assert.equal(getBlobUploadPolicy("book", "books/book.exe"), null);
  assert.equal(getBlobUploadPolicy("cover", "books/cover.png"), null);
  assert.equal(getBlobUploadPolicy("book", "books/../private.pdf"), null);
  assert.equal(getBlobUploadPolicy("book", "books/folder/book.pdf"), null);
});
