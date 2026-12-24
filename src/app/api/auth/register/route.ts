import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { validateOrigin, validatePasswordPolicy, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { FIRST_ADMIN_BOOTSTRAP_KEY, isInstallationAuthenticationEnabled } from "@/lib/installation-mode";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z.string().min(2, "O nome deve ter pelo menos 2 caracteres").max(100),
  email: z.string().email("Email inválido").max(255),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres").max(128),
});

export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    // 1. Anti-CSRF / Origin Check
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    // 2. Rate Limiting por IP (5 registos por 15 minutos por IP)
    const rl = rateLimit(`register:${clientInfo.ip}`, {
      max: 5,
      windowMs: 15 * 60 * 1000,
      blockDurationMs: 30 * 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: `Muitas tentativas de registo. Aguarde ${rl.retryAfterSeconds || 600} segundos.` },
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
      return NextResponse.json({ erro: "A instalação ainda não está aberta para autenticação" }, { status: 503 });
    }

    // 3. Bloqueia utilizadores já autenticados
    const session = await getServerSession(authOptions);
    if (session?.user) {
      return NextResponse.json({ erro: "Já está autenticado" }, { status: 400 });
    }

    const body = await req.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { erro: result.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, email, password } = result.data;

    // 4. Política de senhas seguras
    const passwordCheck = validatePasswordPolicy(password, 8);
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

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role: "USER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    // Registo de Auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "AUTH_REGISTER",
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      role: "USER",
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { accountType: "Leitor Comum" },
    });

    return NextResponse.json(
      { message: "Usuário cadastrado com sucesso", user },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erro ao registrar usuário:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao processar o cadastro do usuário") },
      { status: 500 }
    );
  }
}
