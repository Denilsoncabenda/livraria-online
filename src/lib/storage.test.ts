import assert from "node:assert/strict";
import test from "node:test";
import {
  FileValidationError,
  getVercelBlobAccess,
  getStoredBookResponse,
  isPrivateBookBlobUrl,
  validateUploadedFile,
} from "./storage";

test("classifica livros Blob privados e rejeita URL pública como armazenamento de livro", () => {
  const privateUrl = "https://store.private.blob.vercel-storage.com/books/sample.pdf";
  const publicUrl = "https://store.public.blob.vercel-storage.com/books/sample.pdf";
  assert.equal(getVercelBlobAccess(privateUrl), "private");
  assert.equal(isPrivateBookBlobUrl(privateUrl), true);
  assert.equal(getVercelBlobAccess(publicUrl), "public");
  assert.equal(isPrivateBookBlobUrl(publicUrl), false);
});

test("não confia em hosts externos nem em caminhos fora de books", () => {
  assert.equal(isPrivateBookBlobUrl("https://attacker.example/books/sample.pdf"), false);
  assert.equal(
    isPrivateBookBlobUrl("https://store.private.blob.vercel-storage.com/covers/sample.pdf"),
    false
  );
});

test("stream de livro recusa Blob público sem tentar descarregar o conteúdo", async () => {
  const publicUrl = "https://store.public.blob.vercel-storage.com/books/legacy.pdf";
  await assert.rejects(
    getStoredBookResponse(publicUrl),
    /não está num Blob privado válido/,
  );
});

test("upload mantém validação de assinatura binária e MIME", async () => {
  const fakePdf = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "book.pdf", {
    type: "application/pdf",
  });
  await assert.rejects(validateUploadedFile(fakePdf, "book", "PDF"), FileValidationError);

  const validPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "book.pdf", {
    type: "application/pdf",
  });
  const result = await validateUploadedFile(validPdf, "book", "PDF");
  assert.equal(result.detectedFormat, "PDF");
});
