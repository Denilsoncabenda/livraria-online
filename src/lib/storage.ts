import { del, get, put } from "@vercel/blob";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { z } from "zod";
import { prisma } from "./prisma";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books-current";
const BOOKS_ROOT = path.resolve(process.cwd(), BOOKS_STORAGE_PATH);
const PUBLIC_UPLOADS_ROOT = path.resolve(process.cwd(), "public", "uploads");
const BANNERS_SETTINGS_KEY = "HERO_BANNERS";
const PRIVATE_BOOKS_BLOB_TOKEN_ENV = "PRIVATE_BOOKS_READ_WRITE_TOKEN";
const PUBLIC_COVERS_BLOB_TOKEN_ENV = "PUBLIC_COVERS_READ_WRITE_TOKEN";

export const MAX_BOOK_SIZE_BYTES = 50 * 1024 * 1024;
export const MAX_COVER_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_BOOK_MIME_TYPES = ["application/pdf", "application/epub+zip"];
const ALLOWED_COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const MAX_ZIP_ENTRIES = 10000;
const MAX_EPUB_MIMETYPE_BYTES = 256;

export class StorageConfigurationError extends Error {
  constructor() {
    super(
      "Armazenamento Vercel Blob não configurado para este tipo de ficheiro."
    );
    this.name = "StorageConfigurationError";
  }
}

export class FileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export const bookMetadataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "O título é obrigatório")
    .max(191, "O título não pode exceder 191 caracteres"),
  author: z
    .string()
    .trim()
    .min(1, "O autor é obrigatório")
    .max(191, "O autor não pode exceder 191 caracteres"),
  category: z
    .string()
    .trim()
    .max(191, "A categoria não pode exceder 191 caracteres")
    .transform((val) => val || "Geral"),
  price: z.preprocess(
    (val) => {
      if (typeof val === "number") return val;
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) return 0;
        return Number(trimmed);
      }
      return NaN;
    },
    z
      .number({ invalid_type_error: "Preço inválido" })
      .finite("Preço inválido")
      .min(0, "O preço não pode ser negativo")
      .max(99999999.99, "Preço excede o limite permitido")
  ),
  format: z.enum(["PDF", "EPUB"], {
    errorMap: () => ({ message: "Formato inválido. Aceite: PDF ou EPUB" }),
  }),
  description: z
    .string()
    .trim()
    .min(1, "A descrição é obrigatória")
    .max(20000, "A descrição não pode exceder 20.000 caracteres"),
  pages: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return null;
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) return null;
        return Number(trimmed);
      }
      return val;
    },
    z
      .number({ invalid_type_error: "O número de páginas deve ser um número inteiro" })
      .int("O número de páginas deve ser um número inteiro")
      .min(1, "O número de páginas deve ser pelo menos 1")
      .max(50000, "O número de páginas não pode exceder 50.000")
      .nullable()
  ),
});

export type ValidatedBookMetadata = z.infer<typeof bookMetadataSchema>;

export function parseBookFormData(formData: FormData):
  | { success: true; data: ValidatedBookMetadata }
  | { success: false; error: string } {
  const raw = {
    title: typeof formData.get("title") === "string" ? (formData.get("title") as string) : "",
    author: typeof formData.get("author") === "string" ? (formData.get("author") as string) : "",
    category: typeof formData.get("category") === "string" ? (formData.get("category") as string) : "",
    price: formData.get("price"),
    format: typeof formData.get("format") === "string" ? (formData.get("format") as string) : "PDF",
    description:
      typeof formData.get("description") === "string"
        ? (formData.get("description") as string)
        : "",
    pages: formData.get("pages"),
  };

  const parsed = bookMetadataSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message || "Dados do livro inválidos",
    };
  }
  return { success: true, data: parsed.data };
}

export function isRemoteUrl(fileUrl: string): boolean {
  return fileUrl.startsWith("http://") || fileUrl.startsWith("https://");
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
}

export function isVercelBlobEnabled(): boolean {
  return Boolean(
    process.env.PRIVATE_BOOKS_READ_WRITE_TOKEN &&
    process.env.PUBLIC_COVERS_READ_WRITE_TOKEN
  );
}

export function isPrivateBooksBlobEnabled(): boolean {
  return Boolean(process.env[PRIVATE_BOOKS_BLOB_TOKEN_ENV]);
}

function getBlobToken(kind: "book" | "cover", access: "private" | "public"): string | undefined {
  if (kind === "book" && access === "private") {
    return process.env[PRIVATE_BOOKS_BLOB_TOKEN_ENV];
  }

  if (kind === "cover" && access === "public") {
    return process.env[PUBLIC_COVERS_BLOB_TOKEN_ENV];
  }

  return undefined;
}

export function sanitizeFileName(name: string): string {
  const basename = path.basename(name);
  return basename.replace(/[^a-zA-Z0-9.\-_]/g, "_") || "arquivo";
}

export function buildUniqueFileName(name: string): string {
  return `${Date.now()}-${sanitizeFileName(name)}`;
}

function ensureWritableStorageConfigured() {
  if (isVercelRuntime() && !isVercelBlobEnabled()) {
    throw new StorageConfigurationError();
  }
}

function isSafePath(rootDir: string, targetPath: string): boolean {
  const resolved = path.resolve(targetPath);
  const resolvedRoot = path.resolve(rootDir);
  return resolved.startsWith(resolvedRoot + path.sep) || resolved === resolvedRoot;
}

/**
 * Valida a estrutura OCF básica de um ficheiro EPUB a partir do Central Directory ZIP:
 * 1. Assinatura local PK\x03\x04 e End of Central Directory PK\x05\x06.
 * 2. Existência da entrada `mimetype` com conteúdo exato `application/epub+zip`.
 * 3. Existência da entrada `META-INF/container.xml` não vazia.
 */
function isValidEpubBuffer(buffer: Buffer): boolean {
  if (buffer.length < 22) return false;
  // Assinatura local ZIP PK\x03\x04
  if (
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    return false;
  }

  // Localiza End of Central Directory (PK\x05\x06) nos últimos 65557 bytes
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x05 &&
      buffer[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return false;

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (
    totalEntries === 0 ||
    totalEntries > MAX_ZIP_ENTRIES ||
    cdOffset + cdSize > eocdOffset
  ) {
    return false;
  }

  let hasValidMimetype = false;
  let hasContainerXml = false;
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries; idx++) {
    if (cursor + 46 > eocdOffset) return false;
    // Central directory file header signature PK\x01\x02
    if (
      buffer[cursor] !== 0x50 ||
      buffer[cursor + 1] !== 0x4b ||
      buffer[cursor + 2] !== 0x01 ||
      buffer[cursor + 3] !== 0x02
    ) {
      return false;
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > eocdOffset) return false;

    const entryName = buffer.toString("utf-8", nameStart, nameEnd);

    if (entryName === "META-INF/container.xml" && uncompressedSize > 0) {
      hasContainerXml = true;
    }

    if (entryName === "mimetype") {
      if (
        uncompressedSize === 0 ||
        uncompressedSize > MAX_EPUB_MIMETYPE_BYTES ||
        compressedSize > MAX_EPUB_MIMETYPE_BYTES
      ) {
        return false;
      }
      if (localHeaderOffset + 30 > buffer.length) return false;
      if (
        buffer[localHeaderOffset] !== 0x50 ||
        buffer[localHeaderOffset + 1] !== 0x4b ||
        buffer[localHeaderOffset + 2] !== 0x03 ||
        buffer[localHeaderOffset + 3] !== 0x04
      ) {
        return false;
      }

      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buffer.length) return false;

      const compressedSlice = buffer.subarray(dataStart, dataEnd);
      let rawMimetype: Buffer;
      try {
        if (compressionMethod === 0) {
          rawMimetype = compressedSlice;
        } else if (compressionMethod === 8) {
          rawMimetype = zlib.inflateRawSync(compressedSlice, {
            maxOutputLength: MAX_EPUB_MIMETYPE_BYTES,
          });
        } else {
          return false;
        }
      } catch {
        return false;
      }

      if (rawMimetype.toString("utf-8").trim() === "application/epub+zip") {
        hasValidMimetype = true;
      } else {
        return false;
      }
    }

    cursor = nameEnd + extraLen + commentLen;
    if (hasValidMimetype && hasContainerXml) {
      return true;
    }
  }

  return hasValidMimetype && hasContainerXml;
}

function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  // Permite opcionalmente UTF-8 BOM antes de %PDF-
  const offset =
    buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf ? 3 : 0;
  if (buffer.length < offset + 5) return false;
  return buffer.toString("ascii", offset, offset + 5) === "%PDF-";
}

function isJpegBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  );
}

function isPngBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

function isWebpBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

/**
 * Valida tamanho, extensão, MIME declarado e assinatura binária real (magic bytes).
 * Retorna o Buffer já lido para reutilização na gravação.
 */
export async function validateUploadedFile(
  file: File,
  kind: "book" | "cover",
  expectedBookFormat?: "PDF" | "EPUB"
): Promise<{ buffer: Buffer; detectedFormat: "PDF" | "EPUB" | "JPEG" | "PNG" | "WEBP" }> {
  const maxSize = kind === "cover" ? MAX_COVER_SIZE_BYTES : MAX_BOOK_SIZE_BYTES;
  if (file.size <= 0) {
    throw new FileValidationError("O arquivo enviado está vazio");
  }
  if (file.size > maxSize) {
    const maxMB = maxSize / (1024 * 1024);
    throw new FileValidationError(`Arquivo muito grande. Máximo permitido: ${maxMB}MB`);
  }

  const ext = path.extname(file.name || "").toLowerCase();
  const mime = (file.type || "").toLowerCase().trim();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (kind === "book") {
    if (mime && !ALLOWED_BOOK_MIME_TYPES.includes(mime)) {
      throw new FileValidationError(
        `Tipo de arquivo não permitido. Tipos aceites: ${ALLOWED_BOOK_MIME_TYPES.join(", ")}`
      );
    }

    if (ext === ".pdf") {
      if (mime && mime !== "application/pdf") {
        throw new FileValidationError("MIME type incompatível com extensão .pdf");
      }
      if (expectedBookFormat && expectedBookFormat !== "PDF") {
        throw new FileValidationError("O arquivo PDF não corresponde ao formato selecionado (EPUB)");
      }
      if (!isPdfBuffer(buffer)) {
        throw new FileValidationError("Arquivo PDF inválido ou assinatura binária corrompida");
      }
      return { buffer, detectedFormat: "PDF" };
    }

    if (ext === ".epub") {
      if (mime && mime !== "application/epub+zip") {
        throw new FileValidationError("MIME type incompatível com extensão .epub");
      }
      if (expectedBookFormat && expectedBookFormat !== "EPUB") {
        throw new FileValidationError("O arquivo EPUB não corresponde ao formato selecionado (PDF)");
      }
      if (!isValidEpubBuffer(buffer)) {
        throw new FileValidationError(
          "Arquivo EPUB inválido: estrutura OCF (mimetype / META-INF/container.xml) não verificada"
        );
      }
      return { buffer, detectedFormat: "EPUB" };
    }

    throw new FileValidationError("Extensão do livro inválida. Aceite: .pdf ou .epub");
  }

  // kind === "cover"
  if (mime && !ALLOWED_COVER_MIME_TYPES.includes(mime)) {
    throw new FileValidationError(
      `Tipo de imagem não permitido. Tipos aceites: ${ALLOWED_COVER_MIME_TYPES.join(", ")}`
    );
  }

  if (ext === ".jpg" || ext === ".jpeg") {
    if (mime && mime !== "image/jpeg") {
      throw new FileValidationError("MIME type incompatível com extensão JPEG");
    }
    if (!isJpegBuffer(buffer)) {
      throw new FileValidationError("Imagem JPEG inválida ou assinatura binária incorreta");
    }
    return { buffer, detectedFormat: "JPEG" };
  }

  if (ext === ".png") {
    if (mime && mime !== "image/png") {
      throw new FileValidationError("MIME type incompatível com extensão PNG");
    }
    if (!isPngBuffer(buffer)) {
      throw new FileValidationError("Imagem PNG inválida ou assinatura binária incorreta");
    }
    return { buffer, detectedFormat: "PNG" };
  }

  if (ext === ".webp") {
    if (mime && mime !== "image/webp") {
      throw new FileValidationError("MIME type incompatível com extensão WEBP");
    }
    if (!isWebpBuffer(buffer)) {
      throw new FileValidationError("Imagem WEBP inválida ou assinatura binária incorreta");
    }
    return { buffer, detectedFormat: "WEBP" };
  }

  throw new FileValidationError("Extensão de imagem inválida. Aceite: .jpg, .jpeg, .png ou .webp");
}

/**
 * Retorna o caminho absoluto de um arquivo de livro guardado localmente.
 */
export function getBookFilePath(fileName: string): string {
  const safeName = path.basename(fileName);
  const fullPath = path.resolve(BOOKS_ROOT, safeName);

  if (!fullPath.startsWith(BOOKS_ROOT + path.sep) && fullPath !== BOOKS_ROOT) {
    throw new Error("Caminho de arquivo invalido");
  }

  return fullPath;
}

export function bookFileExists(fileUrl: string): boolean {
  if (isRemoteUrl(fileUrl)) {
    return true;
  }
  try {
    return fs.existsSync(getBookFilePath(fileUrl));
  } catch {
    return false;
  }
}

/**
 * Cria um stream de leitura do arquivo apenas para ficheiros locais em dev.
 */
export function createBookReadStream(fileName: string) {
  return fs.createReadStream(getBookFilePath(fileName));
}

async function writeLocalBuffer(
  buffer: Buffer,
  rootDir: string,
  uniqueFileName: string
): Promise<void> {
  ensureWritableStorageConfigured();

  const targetPath = path.resolve(rootDir, uniqueFileName);
  if (!isSafePath(rootDir, targetPath)) {
    throw new Error("Nome de arquivo invalido");
  }

  if (!fs.existsSync(rootDir)) {
    fs.mkdirSync(rootDir, { recursive: true });
  }

  fs.writeFileSync(targetPath, buffer);
}

export async function saveBookFile(
  bookFile: File,
  uniqueFileName = buildUniqueFileName(bookFile.name),
  preloadedBuffer?: Buffer
): Promise<string> {
  const buffer = preloadedBuffer ?? Buffer.from(await bookFile.arrayBuffer());
  const token = getBlobToken("book", "private");

  if (token) {
    const blob = await put(`books/${uniqueFileName}`, buffer, {
      access: "private",
      token,
      addRandomSuffix: false,
      contentType: bookFile.type || undefined,
    });
    return blob.url;
  }

  if (isVercelRuntime()) {
    throw new StorageConfigurationError();
  }

  await writeLocalBuffer(buffer, BOOKS_ROOT, uniqueFileName);
  return uniqueFileName;
}

export async function saveCoverFile(
  coverFile: File,
  uniqueFileName = buildUniqueFileName(coverFile.name),
  preloadedBuffer?: Buffer
): Promise<string> {
  const buffer = preloadedBuffer ?? Buffer.from(await coverFile.arrayBuffer());
  const token = getBlobToken("cover", "public");

  if (token) {
    const blob = await put(`covers/${uniqueFileName}`, buffer, {
      access: "public",
      token,
      addRandomSuffix: false,
      contentType: coverFile.type || undefined,
    });
    return blob.url;
  }

  if (isVercelRuntime()) {
    throw new StorageConfigurationError();
  }

  await writeLocalBuffer(buffer, PUBLIC_UPLOADS_ROOT, uniqueFileName);
  return `/uploads/${uniqueFileName}`;
}

export function getVercelBlobAccess(fileUrl: string): "private" | "public" | null {
  try {
    const parsed = new URL(fileUrl);
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname.endsWith(".private.blob.vercel-storage.com")) return "private";
    if (parsed.hostname.endsWith(".public.blob.vercel-storage.com")) return "public";
    return null;
  } catch {
    return null;
  }
}

export function isPrivateBookBlobUrl(fileUrl: string): boolean {
  return getVercelBlobAccess(fileUrl) === "private" && isAuthorizedVercelBlobUrl(fileUrl, "book");
}

export async function getStoredBookResponse(
  fileUrl: string,
  rangeHeader?: string | null
): Promise<{
  body: ReadableStream<Uint8Array>;
  status: number;
  headers: { get(name: string): string | null };
}> {
  const access = getVercelBlobAccess(fileUrl);
  if (!access || !isAuthorizedVercelBlobUrl(fileUrl, "book")) {
    throw new FileValidationError("URL de armazenamento inválido");
  }

  const requestHeaders: Record<string, string> = {};
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    requestHeaders.range = rangeHeader;
  }

  if (access === "private") {
    const token = getBlobToken("book", access);
    if (!token) throw new StorageConfigurationError();
    const blob = await get(fileUrl, { access, token, headers: requestHeaders });
    if (!blob || blob.statusCode !== 200) {
      throw new FileValidationError("Arquivo não encontrado no armazenamento");
    }
    return {
      body: blob.stream,
      status: blob.headers.get("content-range") ? 206 : 200,
      headers: blob.headers,
    };
  }

  const response = await fetch(fileUrl, { headers: requestHeaders, cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new FileValidationError("Arquivo não encontrado no armazenamento");
  }
  return { body: response.body, status: response.status, headers: response.headers };
}

async function readVercelBlobBuffer(
  fileUrl: string,
  kind: "book" | "cover",
  requiredAccess?: "private" | "public"
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  const access = getVercelBlobAccess(fileUrl);
  if (!access || !isAuthorizedVercelBlobUrl(fileUrl, kind)) {
    throw new FileValidationError("URL de armazenamento invÃ¡lido");
  }
  if (requiredAccess && access !== requiredAccess) {
    throw new FileValidationError(
      kind === "book"
        ? "O arquivo de livro deve estar num Vercel Blob privado"
        : "A capa deve estar num Vercel Blob pÃºblico"
    );
  }

  const fileName = sanitizeFileName(decodeURIComponent(new URL(fileUrl).pathname.split("/").pop() || ""));
  const maxSize = kind === "book" ? MAX_BOOK_SIZE_BYTES : MAX_COVER_SIZE_BYTES;
  let body: ReadableStream<Uint8Array> | null = null;
  let mimeType = "";

  if (access === "private") {
    const token = getBlobToken(kind, access);
    if (!token) throw new StorageConfigurationError();
    const blob = await get(fileUrl, { access, token });
    if (!blob || blob.statusCode !== 200) {
      throw new FileValidationError("Arquivo nÃ£o encontrado no armazenamento");
    }
    if (blob.blob.size > maxSize) {
      throw new FileValidationError(`Arquivo muito grande. MÃ¡ximo permitido: ${maxSize / (1024 * 1024)}MB`);
    }
    body = blob.stream;
    mimeType = blob.blob.contentType;
  } else {
    const response = await fetch(fileUrl, { cache: "no-store" });
    if (!response.ok) throw new FileValidationError("Arquivo nÃ£o encontrado no armazenamento");
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (contentLength > maxSize) {
      throw new FileValidationError(`Arquivo muito grande. MÃ¡ximo permitido: ${maxSize / (1024 * 1024)}MB`);
    }
    body = response.body;
    mimeType = response.headers.get("content-type") || "";
  }

  if (!body) throw new FileValidationError("Arquivo não encontrado no armazenamento");
  const buffer = Buffer.from(await new Response(body).arrayBuffer());
  if (buffer.length > maxSize) {
    throw new FileValidationError(`Arquivo muito grande. MÃ¡ximo permitido: ${maxSize / (1024 * 1024)}MB`);
  }
  return {
    buffer,
    fileName,
    mimeType,
  };
}

export async function validateStoredBlobFile(
  fileUrl: string,
  kind: "book" | "cover",
  expectedBookFormat?: "PDF" | "EPUB"
): Promise<{ buffer: Buffer; detectedFormat: "PDF" | "EPUB" | "JPEG" | "PNG" | "WEBP" }> {
  const { buffer, fileName, mimeType } = await readVercelBlobBuffer(
    fileUrl,
    kind,
    kind === "book" ? "private" : "public"
  );
  const fileBytes = new Uint8Array(buffer.length);
  fileBytes.set(buffer);
  const file = new File([fileBytes], fileName, { type: mimeType });
  return validateUploadedFile(file, kind, expectedBookFormat);
}

function isAuthorizedVercelBlobUrl(fileUrl: string, kind: "book" | "cover"): boolean {
  try {
    const parsed = new URL(fileUrl);
    if (parsed.protocol !== "https:") return false;
    if (!parsed.hostname.endsWith(".blob.vercel-storage.com")) return false;
    const expectedPrefix = kind === "book" ? "/books/" : "/covers/";
    return parsed.pathname.startsWith(expectedPrefix);
  } catch {
    return false;
  }
}

function resolveAuthorizedLocalTarget(
  fileUrl: string,
  kind: "book" | "cover"
): { rootDir: string; targetPath: string } | null {
  if (!fileUrl || isRemoteUrl(fileUrl)) return null;

  if (kind === "book") {
    // Apenas nomes simples (sem separadores de diretório)
    if (fileUrl.includes("/") || fileUrl.includes("\\")) return null;
    const safeName = path.basename(fileUrl);
    if (!safeName || safeName === ".gitkeep" || safeName !== fileUrl) return null;
    return {
      rootDir: BOOKS_ROOT,
      targetPath: path.resolve(BOOKS_ROOT, safeName),
    };
  }

  // kind === "cover": apenas caminhos /uploads/<nome>
  if (!fileUrl.startsWith("/uploads/")) return null;
  const rel = fileUrl.slice("/uploads/".length);
  if (!rel || rel.includes("/") || rel.includes("\\")) return null;
  const safeName = path.basename(rel);
  if (!safeName || safeName === ".gitkeep" || safeName !== rel) return null;
  return {
    rootDir: PUBLIC_UPLOADS_ROOT,
    targetPath: path.resolve(PUBLIC_UPLOADS_ROOT, safeName),
  };
}

function deleteLocalFileSafely(rootDir: string, targetPath: string): boolean {
  if (!fs.existsSync(rootDir) || !fs.existsSync(targetPath)) {
    return false;
  }

  const realRoot = fs.realpathSync(rootDir);
  const stat = fs.lstatSync(targetPath);

  // Nunca seguir symlinks nem eliminar diretórios
  if (stat.isSymbolicLink() || !stat.isFile()) {
    console.warn(`[STORAGE] Eliminação bloqueada (symlink ou não-ficheiro): ${targetPath}`);
    return false;
  }

  const realTarget = fs.realpathSync(targetPath);
  if (!realTarget.startsWith(realRoot + path.sep)) {
    console.warn(`[STORAGE] Eliminação bloqueada (fora do diretório autorizado): ${realTarget}`);
    return false;
  }

  fs.unlinkSync(realTarget);
  return true;
}

async function isFileReferencedAnywhere(
  fileUrl: string,
  kind: "book" | "cover"
): Promise<boolean> {
  if (kind === "book") {
    const count = await prisma.book.count({ where: { fileUrl } });
    return count > 0;
  }

  // Covers are referenced only by books and banner settings in the database.
  const bookCount = await prisma.book.count({ where: { coverUrl: fileUrl } });
  if (bookCount > 0) return true;

  const dbSetting = await prisma.systemSetting.findUnique({
    where: { key: BANNERS_SETTINGS_KEY },
  });
  if (dbSetting?.value) {
    const parsed = JSON.parse(dbSetting.value);
    if (Array.isArray(parsed) && parsed.some((s: any) => s?.imageUrl === fileUrl)) {
      return true;
    }
  }

  return false;
}

/**
 * Remove um ficheiro físico apenas após confirmar que não está referenciado
 * em nenhum livro ou banner da base de dados e respeitando proteções de caminho.
 * Nunca lança erro para não invalidar uma operação de BD já concluída.
 */
export async function deleteStoredFileIfUnreferenced(
  fileUrl: string | null | undefined,
  kind: "book" | "cover"
): Promise<boolean> {
  if (!fileUrl) return false;

  try {
    const referenced = await isFileReferencedAnywhere(fileUrl, kind);
    if (referenced) {
      return false;
    }
  } catch (err) {
    // Se houver dúvida/erro na verificação de referências, preservar o ficheiro
    console.warn("[STORAGE] Verificação de referências falhou; ficheiro preservado:", fileUrl, err);
    return false;
  }

  return deletePhysicalFileOnly(fileUrl, kind);
}

/**
 * Remove um ficheiro recém-criado durante uma requisição que falhou antes de persistir na BD.
 */
export async function deleteCreatedFileBestEffort(
  fileUrl: string | null | undefined,
  kind: "book" | "cover"
): Promise<boolean> {
  if (!fileUrl) return false;
  return deletePhysicalFileOnly(fileUrl, kind);
}

async function deletePhysicalFileOnly(
  fileUrl: string,
  kind: "book" | "cover"
): Promise<boolean> {
  try {
    if (isRemoteUrl(fileUrl)) {
      const access = getVercelBlobAccess(fileUrl);
      if (!access || !isAuthorizedVercelBlobUrl(fileUrl, kind)) {
        return false;
      }
      const token = getBlobToken(kind, access);
      if (!token) return false;
      await del(fileUrl, { token });
      return true;
    }

    const resolved = resolveAuthorizedLocalTarget(fileUrl, kind);
    if (!resolved) {
      return false;
    }
    return deleteLocalFileSafely(resolved.rootDir, resolved.targetPath);
  } catch (err) {
    console.warn("[STORAGE] Falha ao remover ficheiro físico (preservando operação):", fileUrl, err);
    return false;
  }
}
