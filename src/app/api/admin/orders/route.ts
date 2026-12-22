import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";

const listAdminOrdersSchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  status: z.enum(["ALL", "PENDING", "COMPLETED", "CANCELLED", "REFUNDED"]).optional().default("ALL"),
  paymentStatus: z
    .enum(["ALL", "PENDING", "PAID", "FAILED", "CANCELLED", "REFUNDED"])
    .optional()
    .default("ALL"),
  from: z.string().trim().optional().default(""),
  to: z.string().trim().optional().default(""),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
});

// GET /api/admin/orders -> Listagem paginada, filtros e KPIs calculados no servidor
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = listAdminOrdersSchema.safeParse({
      q: searchParams.get("q") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      paymentStatus: searchParams.get("paymentStatus") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Parâmetros inválidos" },
        { status: 400 }
      );
    }

    const { q, status, paymentStatus, from, to, page, pageSize } = parsed.data;
    const where: any = {};

    if (q) {
      where.OR = [
        { orderNumber: { contains: q } },
        { paymentReference: { contains: q } },
        { user: { name: { contains: q } } },
        { user: { email: { contains: q } } },
      ];
    }

    if (status !== "ALL") {
      where.status = status;
    }

    if (paymentStatus !== "ALL") {
      where.paymentStatus = paymentStatus;
    }

    if (from || to) {
      where.createdAt = {};
      if (from) {
        const fromDate = new Date(`${from}T00:00:00.000Z`);
        if (Number.isNaN(fromDate.getTime())) {
          return NextResponse.json({ erro: "Data inicial inválida" }, { status: 400 });
        }
        where.createdAt.gte = fromDate;
      }
      if (to) {
        const toDate = new Date(`${to}T23:59:59.999Z`);
        if (Number.isNaN(toDate.getTime())) {
          return NextResponse.json({ erro: "Data final inválida" }, { status: 400 });
        }
        where.createdAt.lte = toDate;
      }
    }

    const [
      totalFiltered,
      orders,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrRefundedOrders,
      confirmedRevenueAgg,
    ] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              isActive: true,
            },
          },
          _count: {
            select: { items: true },
          },
        },
      }),
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({ where: { status: "COMPLETED", paymentStatus: "PAID" } }),
      prisma.order.count({ where: { status: { in: ["CANCELLED", "REFUNDED"] } } }),
      prisma.order.aggregate({
        where: { status: "COMPLETED", paymentStatus: "PAID" },
        _sum: { totalAmount: true },
      }),
    ]);

    return NextResponse.json({
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        paymentReference: o.paymentReference,
        totalAmount: Number(o.totalAmount),
        currency: o.currency,
        itemsCount: o._count.items,
        paidAt: o.paidAt?.toISOString() ?? null,
        completedAt: o.completedAt?.toISOString() ?? null,
        cancelledAt: o.cancelledAt?.toISOString() ?? null,
        createdAt: o.createdAt.toISOString(),
        user: o.user,
      })),
      pagination: {
        page,
        pageSize,
        total: totalFiltered,
        totalPages: Math.max(1, Math.ceil(totalFiltered / pageSize)),
      },
      summary: {
        totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrRefundedOrders,
        confirmedRevenue: Number(confirmedRevenueAgg._sum.totalAmount || 0),
      },
    });
  } catch (error: any) {
    console.error("Erro ao listar pedidos no admin:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar pedidos") },
      { status: 500 }
    );
  }
}
