/**
 * Logger Avançado de Auditoria e Telemetria
 * Regista todas as ações do sistema: logins, logouts, tentativas falhadas,
 * cadastros, compras, leituras, downloads, alterações de admin,
 * com IP, dispositivo, navegador, sistema operativo e localização (Cidade e País).
 */

import fs from "fs";
import path from "path";

const AUDIT_LOG_DIR = path.join(process.cwd(), "storage", "logs");
const AUDIT_LOG_FILE = path.join(AUDIT_LOG_DIR, "admin-audit.log");

export type AuditAction =
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_LOGOUT"
  | "AUTH_REGISTER"
  | "ADMIN_REGISTER"
  | "BOOK_PURCHASE"
  | "BOOK_READ_START"
  | "BOOK_DOWNLOAD"
  | "BOOK_CREATE"
  | "BOOK_UPDATE"
  | "BOOK_DELETE"
  | "SETTINGS_UPDATE"
  | "BANNER_UPDATE"
  | "LIBRARY_REMOVE_USER_BOOK"
  | "AUDIT_LOGS_CLEARED"
  | "USER_STATUS_UPDATE"
  | "USER_ROLE_UPDATE"
  | "ORDER_CREATE"
  | "ORDER_PAYMENT_CONFIRMED"
  | "ORDER_PAYMENT_REJECTED"
  | "ORDER_CANCELLED"
  | "ORDER_REFUNDED"
  | "ADMIN_ANNOUNCEMENT_SEND"
  | "ADMIN_ANNOUNCEMENT_SEND_ALL";

export interface DeviceInfo {
  browser: string;
  os: string;
  type: "Desktop" | "Mobile" | "Tablet" | "Desconhecido";
}

export interface AuditLogEntry {
  id?: string;
  timestamp: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  role?: "ADMIN" | "USER" | "VISITANTE";
  action: AuditAction;
  ip?: string;
  location?: string;
  device?: DeviceInfo;
  userAgent?: string;
  targetId?: string;
  details?: Record<string, unknown>;
}

const COUNTRY_NAMES: Record<string, string> = {
  AO: "Angola",
  PT: "Portugal",
  BR: "Brasil",
  MZ: "Moçambique",
  CV: "Cabo Verde",
  ST: "São Tomé e Príncipe",
  GW: "Guiné-Bissau",
  ES: "Espanha",
  FR: "França",
  US: "Estados Unidos",
  GB: "Reino Unido",
  DE: "Alemanha",
  ZA: "África do Sul",
  NA: "Namíbia",
};

function ensureLogDir() {
  if (!fs.existsSync(AUDIT_LOG_DIR)) {
    fs.mkdirSync(AUDIT_LOG_DIR, { recursive: true });
  }
}

/**
 * Analisa a string de User-Agent e retorna informações detalhadas sobre o dispositivo.
 */
export function parseUserAgent(uaString?: string | null): DeviceInfo {
  if (!uaString) {
    return { browser: "Desconhecido", os: "Desconhecido", type: "Desconhecido" };
  }

  const ua = uaString.toLowerCase();

  // Tipo de dispositivo
  let type: "Desktop" | "Mobile" | "Tablet" | "Desconhecido" = "Desktop";
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) {
    type = "Tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    type = "Mobile";
  }

  // Sistema Operativo
  let os = "Outro SO";
  if (ua.includes("windows nt 10.0")) os = "Windows 10/11";
  else if (ua.includes("windows nt 6.3")) os = "Windows 8.1";
  else if (ua.includes("windows nt 6.1")) os = "Windows 7";
  else if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("macintosh") || ua.includes("mac os x")) os = "macOS";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) os = "iOS";
  else if (ua.includes("linux")) os = "Linux";

  // Navegador
  let browser = "Navegador Desconhecido";
  if (ua.includes("edg/")) browser = "Microsoft Edge";
  else if (ua.includes("chrome/") && !ua.includes("edg/")) browser = "Google Chrome";
  else if (ua.includes("safari/") && !ua.includes("chrome/")) browser = "Apple Safari";
  else if (ua.includes("firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("opera") || ua.includes("opr/")) browser = "Opera";

  return { browser, os, type };
}

/**
 * Extrai IP, localização (Cidade e País) e dispositivo a partir de cabeçalhos HTTP.
 */
export function extractClientInfo(headersOrReq: any): {
  ip: string;
  userAgent: string;
  device: DeviceInfo;
  location: string;
} {
  let headers: Headers;
  if (headersOrReq instanceof Headers) {
    headers = headersOrReq;
  } else if (headersOrReq?.headers instanceof Headers) {
    headers = headersOrReq.headers;
  } else if (typeof headersOrReq?.headers?.get === "function") {
    headers = headersOrReq.headers;
  } else if (typeof headersOrReq?.get === "function") {
    headers = headersOrReq;
  } else {
    headers = new Headers(headersOrReq?.headers || {});
  }

  const rawIp =
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    "127.0.0.1";

  const ip = rawIp === "::1" || rawIp === "127.0.0.1" ? "127.0.0.1 (Localhost)" : rawIp;
  const uaString = headers.get("user-agent") || "";
  const device = parseUserAgent(uaString);

  // Extração de Cidade e País
  const rawCountry =
    headers.get("cf-ipcountry") ||
    headers.get("x-vercel-ip-country") ||
    headers.get("x-country-name") ||
    "";

  const countryName = COUNTRY_NAMES[rawCountry.toUpperCase()] || rawCountry;
  const city = headers.get("x-vercel-ip-city") || headers.get("cf-ipcity") || headers.get("x-city") || "";

  let location = "Luanda, Angola"; // Padrão da plataforma quando em rede local/Angola
  if (city && countryName) {
    location = `${city}, ${countryName}`;
  } else if (countryName) {
    location = countryName;
  } else if (ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    location = "Luanda, Angola (Rede Local)";
  }

  return { ip, userAgent: uaString, device, location };
}

import { prisma } from "./prisma";

/**
 * Grava uma entrada no log de auditoria do sistema:
 * 1. Tenta salvar no banco de dados (Prisma AuditLog) para persistência garantida na nuvem
 * 2. Em dev, também tenta espelhar no arquivo admin-audit.log
 */
export async function logAudit(entry: AuditLogEntry): Promise<void> {
  try {
    // 1. Grava no banco de dados
    await prisma.auditLog.create({
      data: {
        action: entry.action,
        userId: entry.userId || null,
        userEmail: entry.userEmail || null,
        userName: entry.userName || null,
        role: entry.role || null,
        ip: entry.ip || null,
        location: entry.location || null,
        device: entry.device ? JSON.stringify(entry.device) : null,
        userAgent: entry.userAgent || null,
        targetId: entry.targetId || null,
        details: entry.details ? JSON.stringify(entry.details) : null,
        timestamp: entry.timestamp ? new Date(entry.timestamp) : new Date(),
      },
    });
  } catch (error) {
    // Silencia falha se banco não estiver acessível
  }

  // 2. Tenta gravar em arquivo se o filesystem permitir (dev)
  try {
    ensureLogDir();
    const line =
      JSON.stringify({
        ...entry,
        timestamp: entry.timestamp || new Date().toISOString(),
      }) + "\n";
    fs.appendFileSync(AUDIT_LOG_FILE, line, "utf-8");
  } catch {
    // Em produção na Vercel (read-only filesystem), não lança erro
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(`[AUDIT - ${entry.action}]`, {
      user: entry.userEmail || entry.userId || "Anónimo",
      ip: entry.ip,
      location: entry.location,
      device: entry.device?.browser ? `${entry.device.os} • ${entry.device.browser}` : undefined,
    });
  }
}

export const logAdminAction = logAudit;

export function createAuditEntry(
  adminId: string,
  action: AuditAction,
  options?: {
    adminEmail?: string;
    targetId?: string;
    details?: Record<string, unknown>;
    ip?: string;
    device?: DeviceInfo;
    location?: string;
    userAgent?: string;
  }
): AuditLogEntry {
  return {
    timestamp: new Date().toISOString(),
    userId: adminId,
    userEmail: options?.adminEmail,
    role: "ADMIN",
    action,
    targetId: options?.targetId,
    details: options?.details,
    ip: options?.ip,
    device: options?.device,
    location: options?.location,
    userAgent: options?.userAgent,
  };
}

export async function getAuditLogs(): Promise<AuditLogEntry[]> {
  // 1. Tenta buscar no banco de dados
  try {
    const dbLogs = await prisma.auditLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 200,
    });

    if (dbLogs.length > 0) {
      return dbLogs.map((log) => ({
        id: log.id,
        timestamp: log.timestamp.toISOString(),
        action: log.action as AuditAction,
        userId: log.userId || undefined,
        userEmail: log.userEmail || undefined,
        userName: log.userName || undefined,
        role: (log.role as any) || undefined,
        ip: log.ip || undefined,
        location: log.location || undefined,
        device: log.device ? JSON.parse(log.device) : undefined,
        userAgent: log.userAgent || undefined,
        targetId: log.targetId || undefined,
        details: log.details ? JSON.parse(log.details) : undefined,
      }));
    }
  } catch (error) {
    // Se tabela ainda não foi criada ou falhou, tenta arquivo
  }

  // 2. Fallback para arquivo
  try {
    if (!fs.existsSync(AUDIT_LOG_FILE)) {
      return [];
    }

    const content = fs.readFileSync(AUDIT_LOG_FILE, "utf-8");
    const lines = content.split("\n").filter((l) => l.trim().length > 0);

    const logs: AuditLogEntry[] = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(lines[i]);
        logs.push({
          ...parsed,
          id: `log-${i}-${Date.parse(parsed.timestamp || "") || i}`,
        });
      } catch {}
    }

    return logs;
  } catch (error) {
    return [];
  }
}

export async function clearAuditLogs(): Promise<boolean> {
  let cleared = false;

  // 1. Limpa no banco de dados
  try {
    await prisma.auditLog.deleteMany({});
    cleared = true;
  } catch {
    // Continua para tentar arquivo
  }

  // 2. Limpa no arquivo se acessível
  try {
    ensureLogDir();
    fs.writeFileSync(AUDIT_LOG_FILE, "", "utf-8");
    cleared = true;
  } catch {
    // Ignora em read-only
  }

  return cleared;
}
