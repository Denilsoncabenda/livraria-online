import fs from "fs";
import path from "path";

const BOOKS_STORAGE_PATH = process.env.BOOKS_STORAGE_PATH || "./storage/books";
const BOOKS_ROOT = path.resolve(process.cwd(), BOOKS_STORAGE_PATH);

/**
 * Retorna o caminho absoluto de um arquivo de livro guardado fora do /public,
 * para que só seja acessível através de uma rota de API autenticada.
 * Previne Path Traversal: verifica que o caminho final está dentro do diretório raiz de livros.
 */
export function getBookFilePath(fileName: string): string {
  // Extrai apenas o basename — nunca permite subpastas ou ".."
  const safeName = path.basename(fileName);
  const fullPath = path.resolve(BOOKS_ROOT, safeName);

  // Garante que o caminho resolvido está dentro do diretório de livros
  if (!fullPath.startsWith(BOOKS_ROOT + path.sep) && fullPath !== BOOKS_ROOT) {
    throw new Error("Caminho de arquivo inválido");
  }

  return fullPath;
}

export function bookFileExists(fileName: string): boolean {
  try {
    return fs.existsSync(getBookFilePath(fileName));
  } catch {
    return false;
  }
}

/**
 * Cria um stream de leitura do arquivo, usado tanto para
 * download quanto para leitura online (streaming de PDF).
 */
export function createBookReadStream(fileName: string) {
  return fs.createReadStream(getBookFilePath(fileName));
}
