import assert from "node:assert/strict";
import test from "node:test";
import { generateBookAccessToken, verifyBookAccessToken } from "./signed-url";

test("book access tokens require a configured secret and verify their signature and expiry", async () => {
  const previousSecret = process.env.NEXTAUTH_SECRET;

  try {
    delete process.env.NEXTAUTH_SECRET;
    await assert.rejects(generateBookAccessToken("book-1", "user-1"), /NEXTAUTH_SECRET/);

    process.env.NEXTAUTH_SECRET = "too-short";
    await assert.rejects(generateBookAccessToken("book-1", "user-1"), /32 caracteres/);

    process.env.NEXTAUTH_SECRET = "unit-test-secret-with-more-than-32-characters";
    await assert.rejects(
      generateBookAccessToken("book-1", "guest"),
      /utilizador autenticado/,
    );
    const token = await generateBookAccessToken("book-1", "user-1", 60);
    const payload = await verifyBookAccessToken(token);
    assert.equal(payload.bookId, "book-1");
    assert.equal(payload.userId, "user-1");
    assert.ok(payload.exp > Math.floor(Date.now() / 1000));

    const [payloadPart, signature] = token.split(".");
    const tampered = `${payloadPart}.${signature[0] === "0" ? "1" : "0"}${signature.slice(1)}`;
    await assert.rejects(verifyBookAccessToken(tampered), /Assinatura/);

    const expired = await generateBookAccessToken("book-1", "user-1", -1);
    await assert.rejects(verifyBookAccessToken(expired), /expirado/);

    const malformedPayload = Buffer.from(JSON.stringify({ bookId: "book-1", userId: "guest", exp: 99_999_999_999 })).toString("base64url");
    const guestSignature = (await import("node:crypto")).default
      .createHmac("sha256", process.env.NEXTAUTH_SECRET)
      .update(malformedPayload)
      .digest("hex");
    await assert.rejects(
      verifyBookAccessToken(`${malformedPayload}.${guestSignature}`),
      /Conteúdo do token inválido/,
    );
  } finally {
    if (previousSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = previousSecret;
  }
});
