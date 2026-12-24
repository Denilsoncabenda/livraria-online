import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { buildAccountStatusNotification, notifyUserSafely } from "@/lib/notifications";
import {
  lockActiveAdmins,
  lockAdminUserForUpdate,
  lockAdminUserMutationMutex,
} from "@/lib/transaction-locks";

export const dynamic = "force-dynamic";

const userIdParamSchema = z.string().trim().min(1, "ID de utilizador inválido").max(191);

const updateUserSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(["USER", "ADMIN"]).optional(),
  })
  .refine((data) => data.isActive !== undefined || data.role !== undefined, {
    message: "Informe pelo menos um campo para actualizar (isActive ou role)",
  });

class AdminUserActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// GET /api/admin/users/[id] -> Detalhes completos do utilizador, livros e últimos 20 logs (sem password)
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const idCheck = userIdParamSchema.safeParse(params.id);
    if (!idCheck.success) {
      return NextResponse.json({ erro: idCheck.error.errors[0].message }, { status: 400 });
    }
    const targetId = idCheck.data;

    const user = await prisma.user.findUnique({
      where: { id: targetId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        library: {
          orderBy: { savedAt: "desc" },
          include: {
            book: {
              select: {
                id: true,
                title: true,
                author: true,
                format: true,
                price: true,
                pages: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ erro: "Utilizador não encontrado" }, { status: 404 });
    }

    const recentLogs = await prisma.auditLog.findMany({
      where: {
        OR: [{ userId: user.id }, { userEmail: user.email }, { targetId: user.id }],
      },
      orderBy: { timestamp: "desc" },
      take: 20,
      select: {
        id: true,
        timestamp: true,
        action: true,
        role: true,
        ip: true,
        location: true,
        details: true,
      },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      library: user.library.map((ub) => ({
        id: ub.id,
        bookId: ub.bookId,
        purchased: ub.purchased,
        saved: ub.saved,
        lastPageRead: ub.lastPageRead,
        savedAt: ub.savedAt.toISOString(),
        book: {
          id: ub.book.id,
          title: ub.book.title,
          author: ub.book.author,
          format: ub.book.format,
          price: Number(ub.book.price),
          pages: ub.book.pages,
        },
      })),
      recentLogs: recentLogs.map((log) => ({
        id: log.id,
        timestamp: log.timestamp.toISOString(),
        action: log.action,
        role: log.role,
        ip: log.ip,
        location: log.location,
        details: log.details,
      })),
    });
  } catch (error: any) {
    console.error("Erro ao consultar detalhes do utilizador:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar detalhes do utilizador") },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/users/[id] -> Activa/desactiva conta ou altera papel USER/ADMIN com transacção segura
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const clientInfo = extractClientInfo(req);

    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const currentAdminId = (session.user as any).id as string;
    const currentAdminEmail = (session.user as any).email as string | undefined;
    const currentAdminName = (session.user as any).name as string | undefined;

    const idCheck = userIdParamSchema.safeParse(params.id);
    if (!idCheck.success) {
      return NextResponse.json({ erro: idCheck.error.errors[0].message }, { status: 400 });
    }
    const targetId = idCheck.data;

    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const { isActive, role } = parsed.data;

    const result = await prisma.$transaction(
      async (tx) => {
        // Uma linha estável serializa rebaixamentos/desactivações de administradores.
        await lockAdminUserMutationMutex(tx);

        const target = await lockAdminUserForUpdate(tx, targetId);

        if (!target) {
          throw new AdminUserActionError("Utilizador não encontrado", 404);
        }

        if (target.id === currentAdminId) {
          if (isActive === false) {
            throw new AdminUserActionError(
              "Não é permitido desactivar a sua própria conta administrativa.",
              400
            );
          }
          if (role !== undefined && role !== "ADMIN") {
            throw new AdminUserActionError(
              "Não é permitido remover o seu próprio papel administrativo.",
              400
            );
          }
        }

        const nextIsActive = isActive !== undefined ? isActive : target.isActive;
        const nextRole = role !== undefined ? role : target.role;

        // Protecção do último administrador activo (cobre desactivação ou rebaixamento)
        if (target.role === "ADMIN" && target.isActive && (nextRole !== "ADMIN" || !nextIsActive)) {
          const activeAdminIds = await lockActiveAdmins(tx);
          const otherActiveAdmins = activeAdminIds.filter((id) => id !== target.id).length;
          if (otherActiveAdmins === 0) {
            throw new AdminUserActionError(
              "Operação bloqueada: o sistema deve manter pelo menos um administrador activo.",
              400
            );
          }
        }

        const updated = await tx.user.update({
          where: { id: target.id },
          data: {
            isActive: nextIsActive,
            role: nextRole,
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        return { previous: target, updated };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      }
    );

    const { previous, updated } = result;

    if (previous.isActive !== updated.isActive) {
      await notifyUserSafely(buildAccountStatusNotification(updated, updated.isActive, updated.updatedAt.getTime()));
    }

    if (previous.isActive !== updated.isActive) {
      await logAudit({
        timestamp: new Date().toISOString(),
        action: "USER_STATUS_UPDATE",
        userId: currentAdminId,
        userEmail: currentAdminEmail,
        userName: currentAdminName,
        role: "ADMIN",
        targetId: updated.id,
        ip: clientInfo.ip,
        device: clientInfo.device,
        location: clientInfo.location,
        userAgent: clientInfo.userAgent,
        details: {
          targetUserName: updated.name,
          targetUserEmail: updated.email,
          previousStatus: previous.isActive ? "Ativo" : "Inativo",
          newStatus: updated.isActive ? "Ativo" : "Inativo",
        },
      });
    }

    if (previous.role !== updated.role) {
      await logAudit({
        timestamp: new Date().toISOString(),
        action: "USER_ROLE_UPDATE",
        userId: currentAdminId,
        userEmail: currentAdminEmail,
        userName: currentAdminName,
        role: "ADMIN",
        targetId: updated.id,
        ip: clientInfo.ip,
        device: clientInfo.device,
        location: clientInfo.location,
        userAgent: clientInfo.userAgent,
        details: {
          targetUserName: updated.name,
          targetUserEmail: updated.email,
          previousRole: previous.role,
          newRole: updated.role,
        },
      });
    }

    return NextResponse.json({
      sucesso: true,
      user: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error: any) {
    if (error instanceof AdminUserActionError) {
      return NextResponse.json({ erro: error.message }, { status: error.status });
    }
    if (error?.code === "P2034") {
      return NextResponse.json(
        { erro: "Conflito de concorrência ao actualizar utilizador. Tente novamente." },
        { status: 409 }
      );
    }
    console.error("Erro ao actualizar utilizador:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao actualizar utilizador") },
      { status: 500 }
    );
  }
}
