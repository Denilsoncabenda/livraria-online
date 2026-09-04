import { NextRequest } from "next/server";

// Lista de senhas extremamente comuns e inseguras
const COMMON_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "password",
  "password123",
  "admin",
  "admin123",
  "admin2024",
  "admin2025",
  "admin2026",
  "qwerty",
  "1234567",
  "secret",
  "welcome",
  "livraria",
  "livraria123",
  "livros123",
  "mudar123",
  "trocar123",
  "111111",
  "000000",
]);

/**
 * Valida a força da senha de acordo com a política de segurança.
 */
export function validatePasswordPolicy(password: string, minLength = 8): { valid: boolean; message?: string } {
  if (!password || password.length < minLength) {
    return { valid: false, message: `A senha deve conter no mínimo ${minLength} caracteres.` };
  }

  if (COMMON_PASSWORDS.has(password.toLowerCase().trim())) {
    return { valid: false, message: "A senha fornecida é muito comum e insegura. Escolha uma senha mais forte." };
  }

  if (/^(.)\1+$/.test(password)) {
    return { valid: false, message: "A senha não pode ser formada por caracteres todos repetidos." };
  }

  return { valid: true };
}

/**
 * Validação de Origem para proteção contra CSRF.
 * Suporta acesso via localhost, IPs de rede local (192.168.x.x, 10.x.x.x) e domínios de produção.
 */
export function validateOrigin(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return true;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  // Se não tem origin nem referer (ex: chamadas internas do Next.js), permite
  if (!origin && !referer) {
    return true;
  }

  const extractHost = (urlStr: string) => {
    try {
      return new URL(urlStr).host;
    } catch {
      return null;
    }
  };

  const originHost = origin ? extractHost(origin) : null;
  const refererHost = referer ? extractHost(referer) : null;

  // 1. Se origin ou referer bater com o host
  if (host) {
    if (originHost && (originHost === host || host.startsWith(originHost))) return true;
    if (refererHost && (refererHost === host || host.startsWith(refererHost))) return true;
  }

  // 2. Em ambiente Vercel (.vercel.app), permite domínios do próprio projeto
  if (originHost?.endsWith(".vercel.app") || refererHost?.endsWith(".vercel.app")) {
    return true;
  }

  // 3. Em ambiente local/LAN (IPs privados ou localhost), permite
  if (
    !host ||
    host.includes("localhost") ||
    host.includes("127.0.0.1") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    host.startsWith("172.")
  ) {
    return true;
  }

  return false;
}

/**
 * Validação Anti-Hotlinking para ficheiros estáticos e streams de livros.
 * Permite acessos locais, navegação direta e solicitações do mesmo domínio.
 */
export function isAllowedReferer(req: NextRequest): boolean {
  const referer = req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  // Se não houver referer (ex: navegação direta no browser, leitor web carregando blob), permite
  if (!referer || !host) {
    return true;
  }

  try {
    const refererHost = new URL(referer).host;
    if (refererHost === host) return true;

    // Permite domínios vercel
    if (refererHost.endsWith(".vercel.app") || host.endsWith(".vercel.app")) {
      return true;
    }

    // Em ambiente local ou rede privada, permite
    if (
      host.includes("localhost") ||
      host.includes("127.0.0.1") ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      host.startsWith("172.") ||
      refererHost.includes("localhost") ||
      refererHost.includes("127.0.0.1") ||
      refererHost.startsWith("192.168.")
    ) {
      return true;
    }
  } catch {
    return true;
  }

  return false;
}

/**
 * Sanitiza mensagens de erro em produção para nunca expor stack traces.
 */
export function getSafeErrorMessage(error: any, defaultMessage = "Ocorreu um erro interno no servidor"): string {
  if (process.env.NODE_ENV !== "production") {
    return error?.message || defaultMessage;
  }

  // Se a mensagem for explícita e não expuser stack traces ou senhas
  if (error?.message && typeof error.message === "string" && !error.message.includes("at ") && !error.message.includes("mysql://")) {
    return error.message;
  }

  return defaultMessage;
}
