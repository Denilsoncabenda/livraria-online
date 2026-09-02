import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { validateOrigin, validatePasswordPolicy, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";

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

    // 3. Bloqueia utilizadores já autenticados
    const session = await getServerSession(authOptions);
    if (session?.user) {
      return NextResponse.json({ erro: "Já está autenticado" }, { status: 400 });
    }

    // 4. Verifica flag de registo no .env
    const adminRegistrationEnabled = process.env.ADMIN_REGISTRATION_ENABLED;
    if (!adminRegistrationEnabled || adminRegistrationEnabled !== "true") {
      return NextResponse.json(
        { erro: "Registo de administrador está desativado neste ambiente" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const result = adminRegisterSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { erro: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, email, password, adminSecret } = result.data;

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

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return NextResponse.json(
        { erro: "Este email já está cadastrado no sistema" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const adminUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role: "ADMIN",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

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
