import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";

const listUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  role: z.enum(["ALL", "USER", "ADMIN"]).optional().default("ALL"),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).optional().default("ALL"),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
});

// GET /api/admin/users -> Lista paginada de utilizadores com filtros e métricas (sem password)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = listUsersQuerySchema.safeParse({
      q: searchParams.get("q") ?? undefined,
      role: searchParams.get("role") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Parâmetros de consulta inválidos" },
        { status: 400 }
      );
    }

    const { q, role, status, page, pageSize } = parsed.data;
    const where: any = {};

    if (q) {
      where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
    }

    if (role !== "ALL") {
      where.role = role;
    }

    if (status === "ACTIVE") {
      where.isActive = true;
    } else if (status === "INACTIVE") {
      where.isActive = false;
    }

    const [
      totalFiltered,
      users,
      totalUsers,
      totalAdmins,
      totalReaders,
      totalActive,
      totalInactive,
    ] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { library: true },
          },
        },
      }),
      prisma.user.count(),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.user.count({ where: { role: "USER" } }),
      prisma.user.count({ where: { isActive: true } }),
      prisma.user.count({ where: { isActive: false } }),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
        booksCount: u._count.library,
      })),
      pagination: {
        page,
        pageSize,
        total: totalFiltered,
        totalPages,
      },
      summary: {
        totalUsers,
        totalAdmins,
        totalReaders,
        totalActive,
        totalInactive,
      },
    });
  } catch (error: any) {
    console.error("Erro ao listar utilizadores:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar utilizadores") },
      { status: 500 }
    );
  }
}
