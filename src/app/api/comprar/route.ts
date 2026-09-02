import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { logAudit, extractClientInfo } from "@/lib/audit-log";

const comprarSchema = z.object({
  bookId: z.string().cuid("ID do livro inválido"),
  paymentReference: z.string().max(100).optional(),
});

// POST /api/comprar -> registra a compra/aquisição de um livro pelo usuário logado
export async function POST(req: NextRequest) {
  try {
    const clientInfo = extractClientInfo(req);

    // 1. Anti-CSRF / Origin Check
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ erro: "Você precisa estar conectado para comprar um livro" }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const userRole = (session.user as any).role;
    const userEmail = (session.user as any).email;
    const userName = (session.user as any).name;

    // 2. Rate Limiting por Usuário/IP
    const rl = rateLimit(`checkout:${userId || clientInfo.ip}`, {
      max: 10,
      windowMs: 60 * 1000,
      blockDurationMs: 60 * 1000,
    });
    if (!rl.success) {
      return NextResponse.json(
        { erro: "Muitas requisições de compra consecutivas. Aguarde um instante." },
        { status: 429 }
      );
    }

    // 3. Admin não pode "comprar" livros como leitor
    if (userRole === "ADMIN") {
      return NextResponse.json({ erro: "Administradores não podem comprar livros como leitores" }, { status: 403 });
    }

    const body = await req.json();
    const result = comprarSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ erro: result.error.errors[0].message }, { status: 400 });
    }

    const { bookId } = result.data;

    const book = await prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    // 4. Evita reprocessar compra já efectuada
    const existingPurchase = await prisma.userBook.findUnique({
      where: { userId_bookId: { userId, bookId } },
    });
    if (existingPurchase?.purchased) {
      return NextResponse.json({ message: "Livro já adquirido", userBook: existingPurchase });
    }

    // 5. Marca como comprado e salvo na biblioteca pessoal
    const userBook = await prisma.userBook.upsert({
      where: {
        userId_bookId: {
          userId,
          bookId,
        },
      },
      update: {
        purchased: true,
        saved: true,
      },
      create: {
        userId,
        bookId,
        purchased: true,
        saved: true,
        lastPageRead: 1,
      },
    });

    // 6. Registo de Auditoria com telemetria do dispositivo
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_PURCHASE",
      userId,
      userEmail,
      userName,
      role: "USER",
      targetId: book.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: {
        bookTitle: book.title,
        price: Number(book.price),
        format: book.format,
      },
    });

    return NextResponse.json({
      message: "Livro adquirido com sucesso!",
      userBook,
    });
  } catch (error: any) {
    console.error("Erro ao processar compra:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao processar a aquisição do livro") },
      { status: 500 }
    );
  }
}
