import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import {
  createFirstAdmin,
  FIRST_ADMIN_BOOTSTRAP_CONFIRMATION,
  isFirstAdminBootstrapConfirmed,
} from "../src/lib/admin-bootstrap";
import { validatePasswordPolicy } from "../src/lib/security";

class BootstrapError extends Error {}

/**
 * Loads local variables for `npm run bootstrap:admin` without printing them.
 * Existing process variables always take precedence over values in `.env`.
 */
function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && !(key in process.env)) process.env[key] = value;
  }
}

function getDatabaseName(databaseUrl: string): string {
  try {
    const name = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\/+/, ""));
    if (!name) throw new Error();
    return name;
  } catch {
    throw new BootstrapError("DATABASE_URL inválida para o bootstrap.");
  }
}

loadLocalEnv();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (!isFirstAdminBootstrapConfirmed(process.env.BOOTSTRAP_ADMIN_CONFIRM)) {
    throw new BootstrapError(
      `Bootstrap bloqueado. Defina BOOTSTRAP_ADMIN_CONFIRM=${FIRST_ADMIN_BOOTSTRAP_CONFIRMATION} para autorizar uma execução única.`,
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  const expectedDatabaseName = process.env.BOOTSTRAP_ADMIN_DATABASE_NAME?.trim();
  if (!databaseUrl || !expectedDatabaseName) {
    throw new BootstrapError("Defina DATABASE_URL e BOOTSTRAP_ADMIN_DATABASE_NAME antes do bootstrap.");
  }
  if (getDatabaseName(databaseUrl) !== expectedDatabaseName) {
    throw new BootstrapError("O nome da base em DATABASE_URL não corresponde ao nome confirmado para o bootstrap.");
  }

  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!name || name.length < 2 || name.length > 100) {
    throw new BootstrapError("BOOTSTRAP_ADMIN_NAME deve ter entre 2 e 100 caracteres.");
  }
  if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BootstrapError("BOOTSTRAP_ADMIN_EMAIL deve conter um endereço válido.");
  }
  if (!password || password.length < 10 || password.length > 128) {
    throw new BootstrapError("BOOTSTRAP_ADMIN_PASSWORD deve ter entre 10 e 128 caracteres.");
  }

  const passwordCheck = validatePasswordPolicy(password, 10);
  if (!passwordCheck.valid) {
    throw new BootstrapError(passwordCheck.message || "A password não cumpre a política de segurança.");
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const result = await createFirstAdmin(prisma, { name, email, password: hashedPassword });

  if (result.status === "already-initialized") {
    throw new BootstrapError("Bootstrap recusado: o administrador inicial já foi criado.");
  }
  if (result.status === "database-not-empty") {
    throw new BootstrapError("Bootstrap recusado: a base já contém dados de aplicação.");
  }

  console.log("Bootstrap concluído: foi criado um administrador. Nenhum livro ou registo de auditoria foi criado.");
}

main()
  .catch((error: unknown) => {
    if (error instanceof BootstrapError) {
      console.error(error.message);
    } else {
      console.error("Bootstrap falhou ao aceder à base; verifique a ligação sem partilhar credenciais.");
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
