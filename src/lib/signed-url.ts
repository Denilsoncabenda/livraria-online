import crypto from "crypto";

/** Duração padrão do token de acesso ao livro: 15 minutos. */
const DEFAULT_EXPIRY_SECONDS = 15 * 60;

function getSigningSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("NEXTAUTH_SECRET deve estar configurado com pelo menos 32 caracteres.");
  }
  return secret;
}

export interface BookAccessPayload {
  bookId: string;
  userId: string;
  exp: number;
}

/**
 * Gera um token assinado (HMAC-SHA256) seguro e sem dependências externas.
 * O token tem a estrutura: Base64Url(payload).AssinaturaHex
 */
export async function generateBookAccessToken(
  bookId: string,
  userId: string,
  expirySeconds = DEFAULT_EXPIRY_SECONDS
): Promise<string> {
  if (!bookId || !userId || userId === "guest") {
    throw new Error("Token de leitura exige um utilizador autenticado.");
  }
  const exp = Math.floor(Date.now() / 1000) + expirySeconds;
  const payload: BookAccessPayload = { bookId, userId, exp };
  const secret = getSigningSecret();

  const payloadString = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payloadString)
    .digest("hex");

  return `${payloadString}.${signature}`;
}

/**
 * Valida o token assinado e confirma que ainda está dentro do prazo de validade.
 */
export async function verifyBookAccessToken(token: string): Promise<BookAccessPayload> {
  if (!token || !token.includes(".")) {
    throw new Error("Token inválido");
  }

  const [payloadString, signature] = token.split(".");
  if (!payloadString || !signature) {
    throw new Error("Formato de token inválido");
  }

  // Recalcula a assinatura esperada
  const secret = getSigningSecret();
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payloadString)
    .digest("hex");

  // Comparação segura contra timing attacks (constant-time)
  const sigBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (
    sigBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    throw new Error("Assinatura do token inválida");
  }

  // Decodifica o payload
  const decoded = Buffer.from(payloadString, "base64url").toString("utf-8");
  const payload: BookAccessPayload = JSON.parse(decoded);

  if (
    !payload ||
    typeof payload.bookId !== "string" ||
    !payload.bookId ||
    typeof payload.userId !== "string" ||
    !payload.userId ||
    payload.userId === "guest" ||
    !Number.isSafeInteger(payload.exp)
  ) {
    throw new Error("Conteúdo do token inválido");
  }

  const now = Math.floor(Date.now() / 1000);
  if (now >= payload.exp) {
    throw new Error("Token de acesso expirado");
  }

  return payload;
}
