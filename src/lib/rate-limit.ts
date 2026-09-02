/**
 * Rate Limiter em memória para Next.js API Routes
 * Funciona por processo — adequado para desenvolvimento e produção single-instance.
 * Para produção multi-instância, substitua pelo Upstash Redis ou similar.
 */

interface RateLimitEntry {
  count: number;
  firstRequest: number;
  blocked: boolean;
  blockedUntil?: number;
}

const store = new Map<string, RateLimitEntry>();

// Limpa entradas expiradas de 5 em 5 minutos para evitar memory leak
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    const windowExpired = now - entry.firstRequest > 15 * 60 * 1000; // 15 min
    const blockExpired = entry.blockedUntil && now > entry.blockedUntil;
    if (windowExpired || blockExpired) {
      store.delete(key);
    }
  }
}, 5 * 60 * 1000);

export interface RateLimitOptions {
  /** Número máximo de requisições por janela */
  max: number;
  /** Duração da janela em ms */
  windowMs: number;
  /** Duração do bloqueio após exceder o limite, em ms */
  blockDurationMs?: number;
}

export interface RateLimitResult {
  success: boolean;
  /** Tempo restante de bloqueio em segundos (se bloqueado) */
  retryAfterSeconds?: number;
}

/**
 * Verifica e incrementa o rate limit para uma determinada chave (ex: IP ou email).
 */
export function rateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const { max, windowMs, blockDurationMs = windowMs * 2 } = options;
  const now = Date.now();

  const entry = store.get(key);

  // Se está bloqueado e o bloqueio ainda não expirou
  if (entry?.blocked && entry.blockedUntil && now < entry.blockedUntil) {
    const retryAfterSeconds = Math.ceil((entry.blockedUntil - now) / 1000);
    return { success: false, retryAfterSeconds };
  }

  // Se não existe entrada ou a janela expirou, cria nova
  if (!entry || now - entry.firstRequest > windowMs) {
    store.set(key, { count: 1, firstRequest: now, blocked: false });
    return { success: true };
  }

  // Ainda dentro da janela
  entry.count++;

  if (entry.count > max) {
    entry.blocked = true;
    entry.blockedUntil = now + blockDurationMs;
    store.set(key, entry);
    const retryAfterSeconds = Math.ceil(blockDurationMs / 1000);
    return { success: false, retryAfterSeconds };
  }

  store.set(key, entry);
  return { success: true };
}

/**
 * Obtém o IP real do cliente de uma NextRequest
 */
export function getClientIp(req: Request): string {
  const headers = new Headers((req as any).headers);
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}
