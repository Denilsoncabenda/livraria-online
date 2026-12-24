import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { validateOrigin, validatePasswordPolicy, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { createFirstAdmin, isPublicAdminRegistrationEnabled } from "@/lib/admin-bootstrap";
import { FIRST_ADMIN_BOOTSTRAP_KEY, isInstallationAuthenticationEnabled } from "@/lib/installation-mode";

export const dynamic = "force-dynamic";

const adminRegisterSchema = z.object({
  name: z.string().min(2, "O nome deve ter pelo menos 2 caracteres").max(100),
  email: z.string().email("Email inválido").max(255),
  password: z.string().min(10, "A senha de administrador deve ter pelo menos 10 caracteres").max(128),
  adminSecret: z.string().min(1, "Chave administrativa obrigatória"),
});

export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    // 1. Anti-CSRF
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    // 2. Rate Limiting estrito para admin (3 tentativas por 30 minutos por IP)
    const rl = rateLimit(`admin-register:${clientInfo.ip}`, {
      max: 3,
      windowMs: 30 * 60 * 1000,
      blockDurationMs: 60 * 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: `Muitas tentativas. Bloqueado por ${rl.retryAfterSeconds || 1800} segundos.` },
        { status: 429 }
      );
    }

    const authenticationEnabled = await isInstallationAuthenticationEnabled(async () => {
      const marker = await prisma.installationBootstrap.findUnique({
        where: { key: FIRST_ADMIN_BOOTSTRAP_KEY },
        select: { key: true },
      });
      return marker !== null;
    });
    if (!authenticationEnabled) {
      return NextResponse.json({ erro: "O registo administrativo público está indisponível durante a instalação" }, { status: 503 });
    }

    // 3. Bloqueia utilizadores já autenticados
    const session = await getServerSession(authOptions);
    if (session?.user) {
      return NextResponse.json({ erro: "Já está autenticado" }, { status: 400 });
    }

    // 4. Verifica flag de registo no .env
    if (!isPublicAdminRegistrationEnabled(process.env.ADMIN_REGISTRATION_ENABLED)) {
      return NextResponse.json(
        { erro: "Registo de administrador está desativado neste ambiente" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsedBody = adminRegisterSchema.safeParse(body);

    if (!parsedBody.success) {
      return NextResponse.json(
        { erro: parsedBody.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, email, password, adminSecret } = parsedBody.data;

    // 5. Verifica a chave secreta administrativa
    const expectedSecret = process.env.ADMIN_REGISTRATION_SECRET;
    if (!expectedSecret || adminSecret !== expectedSecret) {
      return NextResponse.json(
        { erro: "Chave administrativa inválida" },
        { status: 403 }
      );
    }

    // 6. Política de senhas para admin
    const passwordCheck = validatePasswordPolicy(password, 10);
    if (!passwordCheck.valid) {
      return NextResponse.json({ erro: passwordCheck.message }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return NextResponse.json(
        { erro: "Este email já está cadastrado no sistema" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const bootstrapResult = await createFirstAdmin(prisma, {
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    if (bootstrapResult.status === "already-initialized") {
      return NextResponse.json(
        { erro: "O administrador inicial já foi criado; o registo está encerrado." },
        { status: 409 },
      );
    }
    if (bootstrapResult.status === "database-not-empty") {
      return NextResponse.json(
        { erro: "O registo administrativo inicial está encerrado porque a aplicação já foi inicializada." },
        { status: 403 },
      );
    }
    const adminUser = bootstrapResult.user;

    // 7. Registo no log de auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "ADMIN_REGISTER",
      userId: adminUser.id,
      userEmail: adminUser.email,
      userName: adminUser.name,
      role: "ADMIN",
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { accountType: "Administrador do Sistema" },
    });

    return NextResponse.json(
      { message: "Administrador cadastrado com sucesso", user: adminUser },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erro ao registrar administrador:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao processar o cadastro do administrador") },
      { status: 500 }
    );
  }
}
