import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { FileValidationError, validateUploadedFile } from "./storage";

const fixturePath = path.join(process.cwd(), "tests", "fixtures", "reader-multi-chapter.epub");

test("fixture EPUB corresponde à extensão, MIME e formato esperado", async () => {
  const bytes = await readFile(fixturePath);
  const epubFile = new File([new Uint8Array(bytes)], "reader-multi-chapter.epub", {
    type: "application/epub+zip",
  });

  const result = await validateUploadedFile(epubFile, "book", "EPUB");
  assert.equal(result.detectedFormat, "EPUB");
  assert.equal(result.buffer.byteLength, bytes.byteLength);

  const wrongMime = new File([new Uint8Array(bytes)], "reader-multi-chapter.epub", {
    type: "application/pdf",
  });
  await assert.rejects(validateUploadedFile(wrongMime, "book", "EPUB"), FileValidationError);

  await assert.rejects(validateUploadedFile(epubFile, "book", "PDF"), FileValidationError);
});
