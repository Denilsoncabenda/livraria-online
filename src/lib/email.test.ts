import assert from "node:assert/strict";
import test from "node:test";
import { sendEmail } from "@/lib/email";

test("adaptador Resend valida configuração, envia só ao destinatário e propaga falhas", async () => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.RESEND_FROM_EMAIL;
  const oldFetch = globalThis.fetch;
  const request: { url?: string; init?: RequestInit } = {};
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    await assert.rejects(sendEmail({ to: "leitor@example.test", subject: "Teste", html: "<p>Teste</p>", text: "Teste", idempotencyKey: "delivery-1" }), /RESEND_API_KEY/);

    process.env.RESEND_API_KEY = "test-key";
    process.env.RESEND_FROM_EMAIL = "Livraria <no-reply@example.test>";
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      request.url = String(input);
      request.init = init;
      return new Response(JSON.stringify({ id: "resend-email-1" }), { status: 200 });
    }) as typeof fetch;
    const result = await sendEmail({ to: "leitor@example.test", subject: "Teste", html: "<p>Teste</p>", text: "Teste", idempotencyKey: "delivery-1" });
    assert.equal(result.id, "resend-email-1");
    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal((request.init?.headers as Record<string, string>)["Idempotency-Key"], "delivery-1");
    const payload = JSON.parse(String(request.init?.body));
    assert.deepEqual(payload.to, ["leitor@example.test"]);
    assert.equal("cc" in payload || "bcc" in payload, false);
    assert.equal(payload.text, "Teste");

    globalThis.fetch = (async () => new Response(JSON.stringify({ message: "domínio não verificado" }), { status: 403 })) as typeof fetch;
    await assert.rejects(sendEmail({ to: "leitor@example.test", subject: "Teste", html: "<p>Teste</p>", text: "Teste", idempotencyKey: "delivery-1" }), /Resend \(403\)/);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.RESEND_FROM_EMAIL; else process.env.RESEND_FROM_EMAIL = oldFrom;
  }
});
