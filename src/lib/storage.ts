import fs from "fs";
import path from "path";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";

/**
 * Retorna o caminho absoluto de um arquivo de livro guardado fora do /public,
 * para que só seja acessível através de uma rota de API autenticada.
 */
export function getBookFilePath(fileName: string) {
  return path.join(process.cwd(), BOOKS_STORAGE_PATH, fileName);
}

export function bookFileExists(fileName: string) {
  return fs.existsSync(getBookFilePath(fileName));
}

/**
 * Cria um stream de leitura do arquivo, usado tanto para
 * download quanto para leitura online (streaming de PDF).
 */
export function createBookReadStream(fileName: string) {
  return fs.createReadStream(getBookFilePath(fileName));
}
