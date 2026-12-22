import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { extractClientInfo } from "@/lib/audit-log";
import { createOrderForUser, OrderDomainError } from "@/lib/orders";

export const dynamic = "force-dynamic";

const createOrderSchema = z.object({
  bookIds: z
    .array(z.string().trim().min(1, "ID de livro inválido").max(191))
    .min(1, "Seleccione pelo menos um livro")
    .max(50, "Máximo de 50 livros por pedido"),
  paymentMethod: z.enum(["MANUAL_TRANSFER", "REFERENCE"]).optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(10),
});

// GET /api/orders -> Lista os pedidos do próprio utilizador autenticado
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
    }

    const userId = (session.user as any).id as string;
    const { searchParams } = new URL(req.url);
    const parsed = listOrdersQuerySchema.safeParse({
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json({ erro: "Parâmetros inválidos" }, { status: 400 });
    }

    const { page, pageSize } = parsed.data;
    const where = { userId };

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          items: {
            select: {
              id: true,
              bookId: true,
              bookTitle: true,
              unitPrice: true,
            },
          },
        },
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
        paidAt: o.paidAt?.toISOString() ?? null,
        completedAt: o.completedAt?.toISOString() ?? null,
        cancelledAt: o.cancelledAt?.toISOString() ?? null,
        createdAt: o.createdAt.toISOString(),
        items: o.items.map((it) => ({
          id: it.id,
          bookId: it.bookId,
          bookTitle: it.bookTitle,
          unitPrice: Number(it.unitPrice),
        })),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error: any) {
    console.error("Erro ao listar pedidos do utilizador:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar os seus pedidos") },
      { status: 500 }
    );
  }
}

// POST /api/orders -> Cria um novo pedido (gratuito -> COMPLETED/PAID; pago/misto -> PENDING)
export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { erro: "Precisa de iniciar sessão para efectuar um pedido." },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;
    const userEmail = (session.user as any).email as string | undefined;
    const userName = (session.user as any).name as string | undefined;

    if (userRole === "ADMIN") {
      return NextResponse.json(
        { erro: "Administradores não podem efectuar compras através da conta administrativa." },
        { status: 403 }
      );
    }

    const rl = rateLimit(`orders-create:${userId || clientInfo.ip}`, {
      max: 10,
      windowMs: 60 * 1000,
      blockDurationMs: 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: "Demasiados pedidos em sequência. Aguarde um momento." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { erro: parsed.error.errors[0]?.message || "Dados do pedido inválidos" },
        { status: 400 }
      );
    }

    const { order, idempotent } = await createOrderForUser({
      userId,
      userEmail,
      userName,
      bookIds: parsed.data.bookIds,
      paymentMethod: parsed.data.paymentMethod,
      idempotencyKey: parsed.data.idempotencyKey,
      clientInfo,
    });

    const isPaid = order.paymentStatus === "PAID" && order.status === "COMPLETED";

    return NextResponse.json(
      {
        message: isPaid
          ? "Pedido concluído! Os livros já estão disponíveis na sua biblioteca."
          : "Pedido registado com sucesso! Aguarde a confirmação do pagamento para aceder aos livros.",
        idempotent,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          paymentReference: order.paymentReference,
          totalAmount: Number(order.totalAmount),
          currency: order.currency,
          paidAt: order.paidAt?.toISOString() ?? null,
          completedAt: order.completedAt?.toISOString() ?? null,
          createdAt: order.createdAt.toISOString(),
          items: order.items.map((it) => ({
            id: it.id,
            bookId: it.bookId,
            bookTitle: it.bookTitle,
            unitPrice: Number(it.unitPrice),
          })),
        },
      },
      { status: idempotent ? 200 : 201 }
    );
  } catch (error: any) {
    if (error instanceof OrderDomainError) {
      return NextResponse.json({ erro: error.message }, { status: error.status });
    }
    if (error?.code === "P2034" || error?.code === "P2002") {
      return NextResponse.json(
        { erro: "Pedido em processamento ou duplicado. Verifique os seus pedidos." },
        { status: 409 }
      );
    }
    console.error("Erro ao criar pedido:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao processar o pedido") },
      { status: 500 }
    );
  }
}
