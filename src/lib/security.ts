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

function extractHost(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.host.toLowerCase();
  } catch {
    return null;
  }
}

function stripPort(host: string): string {
  const trimmed = host.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const endBracket = trimmed.indexOf("]");
    return endBracket !== -1 ? trimmed.slice(1, endBracket) : trimmed;
  }
  const colonIdx = trimmed.indexOf(":");
  return colonIdx !== -1 ? trimmed.slice(0, colonIdx) : trimmed;
}

function isLocalOrPrivateHost(host: string): boolean {
  const hostname = stripPort(host);
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!ipv4Match) {
    return false;
  }

  const octets = ipv4Match.slice(1, 5).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = octets;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12

  return false;
}

function getTrustedProductionHosts(): Set<string> {
  const allowed = new Set<string>();

  const urlCandidates = [process.env.NEXTAUTH_URL];
  for (const raw of urlCandidates) {
    if (!raw) continue;
    const h = extractHost(raw);
    if (h) allowed.add(h);
  }

  const hostCandidates = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const raw of hostCandidates) {
    if (!raw) continue;
    const cleaned = raw.replace(/^https?:\/\//i, "").split("/")[0].trim().toLowerCase();
    if (cleaned) allowed.add(cleaned);
  }

  if (process.env.ALLOWED_ORIGINS) {
    for (const entry of process.env.ALLOWED_ORIGINS.split(",")) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      const h = extractHost(trimmed) || trimmed.replace(/^https?:\/\//i, "").split("/")[0].toLowerCase();
      if (h) allowed.add(h);
    }
  }

  return allowed;
}

/**
 * Validação de Origem para proteção contra CSRF.
 * - Métodos seguros (GET, HEAD, OPTIONS) são permitidos.
 * - Rejeita Origin e Referer contraditórios ou inválidos (ex: "null").
 * - Em desenvolvimento: aceita apenas origens locais/LAN válidas.
 * - Em produção: valida contra hosts explícitos confiáveis (NEXTAUTH_URL / VERCEL_*),
 *   sem bypass por localhost/IP privado e sem aceitação genérica de *.vercel.app.
 */
export function validateOrigin(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase())) {
    return true;
  }

  const secFetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  // Chamadas internas / não-browser sem Origin nem Referer
  if (!origin && !referer) {
    return true;
  }

  const originHost = origin ? extractHost(origin) : null;
  const refererHost = referer ? extractHost(referer) : null;

  // Se o cabeçalho foi enviado mas não representa uma origem HTTP(S) válida (ex: Origin: null)
  if (origin && !originHost) {
    return false;
  }
  if (referer && !refererHost) {
    return false;
  }

  // Origin e Referer presentes mas contraditórios
  if (originHost && refererHost && originHost !== refererHost) {
    return false;
  }

  const targetHost = originHost || refererHost;
  if (!targetHost) {
    return false;
  }

  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    // Em desenvolvimento, aceita apenas origens locais/LAN reais ou hosts explicitamente configurados
    if (isLocalOrPrivateHost(targetHost)) {
      const requestHost = req.headers.get("host")?.toLowerCase();
      if (requestHost && !isLocalOrPrivateHost(requestHost)) {
        return false;
      }
      return true;
    }

    const trustedHosts = getTrustedProductionHosts();
    return trustedHosts.has(targetHost);
  }

  // Produção: valida estritamente contra hosts confiáveis configurados no ambiente
  const trustedHosts = getTrustedProductionHosts();
  if (trustedHosts.size > 0) {
    return trustedHosts.has(targetHost);
  }

  // Fallback seguro caso nenhuma variável de domínio esteja definida:
  // usa x-forwarded-host apenas na Vercel ou quando proxy confiável está explícito
  const trustProxy = process.env.VERCEL === "1" || process.env.TRUST_PROXY_HOST === "true";
  const forwardedHost = trustProxy
    ? req.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase()
    : undefined;
  const directHost = req.headers.get("host")?.toLowerCase();
  const effectiveHost = forwardedHost || directHost;

  return Boolean(effectiveHost && targetHost === effectiveHost);
}

/**
 * Validação Anti-Hotlinking para ficheiros estáticos e streams de livros.
 * Alinhada com a política de validateOrigin():
 * - Navegação directa / pedidos sem Referer continuam permitidos para não quebrar o leitor.
 * - Quando Referer existe, valida contra origens locais/LAN em dev ou whitelist explícita em produção.
 */
export function isAllowedReferer(req: NextRequest): boolean {
  const referer = req.headers.get("referer");

  // Se não houver referer (ex: navegação direta no browser, leitor web carregando blob), permite
  if (!referer) {
    return true;
  }

  const refererHost = extractHost(referer);
  if (!refererHost) {
    return false;
  }

  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    if (isLocalOrPrivateHost(refererHost)) {
      const requestHost = req.headers.get("host")?.toLowerCase();
      if (requestHost && !isLocalOrPrivateHost(requestHost)) {
        return false;
      }
      return true;
    }

    return getTrustedProductionHosts().has(refererHost);
  }

  const trustedHosts = getTrustedProductionHosts();
  if (trustedHosts.size > 0) {
    return trustedHosts.has(refererHost);
  }

  const trustProxy = process.env.VERCEL === "1" || process.env.TRUST_PROXY_HOST === "true";
  const forwardedHost = trustProxy
    ? req.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase()
    : undefined;
  const directHost = req.headers.get("host")?.toLowerCase();
  const effectiveHost = forwardedHost || directHost;

  return Boolean(effectiveHost && refererHost === effectiveHost);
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
