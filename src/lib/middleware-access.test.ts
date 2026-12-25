import assert from "node:assert/strict";
import test from "node:test";
import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";

const TEST_SECRET = "middleware-access-test-secret-with-enough-entropy";

async function requestAsRole(pathname: string, role: "USER" | "ADMIN") {
  const token = await encode({
    token: { sub: `test-${role.toLowerCase()}`, role, isActive: true },
    secret: TEST_SECRET,
  });
  const request = new NextRequest(`http://localhost${pathname}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  return middleware(request);
}

test("USER é redireccionado para fora da administração e ADMIN permanece nela", async () => {
  const originalSecret = process.env.NEXTAUTH_SECRET;
  const originalInstallationMode = process.env.INSTALLATION_MODE;
  process.env.NEXTAUTH_SECRET = TEST_SECRET;
  process.env.INSTALLATION_MODE = "auto";

  try {
    const userResponse = await requestAsRole("/admin/pedidos", "USER");
    assert.equal(userResponse.headers.get("location"), "http://localhost/biblioteca");

    const adminResponse = await requestAsRole("/admin/pedidos", "ADMIN");
    assert.equal(adminResponse.headers.get("location"), null);
  } finally {
    if (originalSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = originalSecret;
    if (originalInstallationMode === undefined) delete process.env.INSTALLATION_MODE;
    else process.env.INSTALLATION_MODE = originalInstallationMode;
  }
});
