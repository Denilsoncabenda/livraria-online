import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { extractClientInfo } from "@/lib/audit-log";
import { createOrderForUser, OrderDomainError } from "@/lib/orders";

export const dynamic = "force-dynamic";

const comprarSchema = z.object({
  bookId: z.string().trim().min(1, "ID do livro inválido").max(191),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
});

// POST /api/comprar -> Endpoint de compatibilidade encaminhado para o fluxo seguro de pedidos.
// Livros pagos criam pedido PENDING sem liberar acesso imediato na biblioteca.
export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { erro: "Precisa de iniciar sessão para adquirir um livro" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id as string;
    const userRole = (session.user as any).role as string;
    const userEmail = (session.user as any).email as string | undefined;
    const userName = (session.user as any).name as string | undefined;

    const rl = rateLimit(`checkout:${userId || clientInfo.ip}`, {
      max: 10,
      windowMs: 60 * 1000,
      blockDurationMs: 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: "Muitas requisições consecutivas. Aguarde um instante." },
        { status: 429 }
      );
    }

    if (userRole === "ADMIN") {
      return NextResponse.json(
        { erro: "Administradores não podem comprar livros como leitores" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = comprarSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ erro: parsed.error.errors[0].message }, { status: 400 });
    }

    const { order, idempotent } = await createOrderForUser({
      userId,
      userEmail,
      userName,
      bookIds: [parsed.data.bookId],
      idempotencyKey: parsed.data.idempotencyKey,
      clientInfo,
    });

    const isPaid = order.paymentStatus === "PAID" && order.status === "COMPLETED";

    return NextResponse.json(
      {
        message: isPaid
          ? "Livro adquirido com sucesso!"
          : "Pedido criado com pagamento pendente. Aguarde a confirmação para aceder ao livro.",
        pendingPayment: !isPaid,
        idempotent,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          totalAmount: Number(order.totalAmount),
          currency: order.currency,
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
    console.error("Erro ao processar compra:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao processar a aquisição do livro") },
      { status: 500 }
    );
  }
}
