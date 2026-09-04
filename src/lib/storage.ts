/**
 * Módulo de Armazenamento — compatível com Vercel Blob (produção) e filesystem local (dev)
 *
 * Em produção (Vercel):
 *   - Os ficheiros de livros são armazenados no Vercel Blob Storage (privado)
 *   - fileUrl contém a URL completa do Vercel Blob (ex: https://xxxx.blob.vercel-storage.com/...)
 *   - As imagens de capa são públicas no Vercel Blob
 *
 * Em desenvolvimento local:
 *   - Os ficheiros continuam a ser guardados em ./storage/books/ como antes
 *   - fileUrl contém apenas o nome do ficheiro
 */

import fs from "fs";
import path from "path";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";
const BOOKS_ROOT = path.resolve(process.cwd(), BOOKS_STORAGE_PATH);

/**
 * Verifica se o fileUrl é uma URL remota (Vercel Blob ou outra CDN)
 */
export function isRemoteUrl(fileUrl: string): boolean {
  return fileUrl.startsWith("http://") || fileUrl.startsWith("https://");
}

/**
 * Retorna o caminho absoluto de um arquivo de livro guardado localmente.
 * Previne Path Traversal: verifica que o caminho final está dentro do diretório raiz de livros.
 */
export function getBookFilePath(fileName: string): string {
  const safeName = path.basename(fileName);
  const fullPath = path.resolve(BOOKS_ROOT, safeName);

  if (!fullPath.startsWith(BOOKS_ROOT + path.sep) && fullPath !== BOOKS_ROOT) {
    throw new Error("Caminho de arquivo inválido");
  }

  return fullPath;
}

export function bookFileExists(fileUrl: string): boolean {
  if (isRemoteUrl(fileUrl)) {
    // Para URLs remotas, assumimos que existem (Vercel Blob garante persistência)
    return true;
  }
  try {
    return fs.existsSync(getBookFilePath(fileUrl));
  } catch {
    return false;
  }
}

/**
 * Cria um stream de leitura do arquivo (apenas para ficheiros locais em dev).
 * Em produção, usa-se a URL direta do Vercel Blob.
 */
export function createBookReadStream(fileName: string) {
  return fs.createReadStream(getBookFilePath(fileName));
}
