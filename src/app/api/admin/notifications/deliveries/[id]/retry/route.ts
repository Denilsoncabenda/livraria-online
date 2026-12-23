import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { retryEmailDelivery } from "@/lib/notifications";
import { getSafeErrorMessage, validateOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const idSchema = z.string().trim().min(1).max(191);

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    if (!validateOrigin(req)) return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const limited = rateLimit(`notification-delivery-retry:${(session.user as any).id}`, { max: 10, windowMs: 60_000, blockDurationMs: 60_000 });
    if (!limited.success) return NextResponse.json({ erro: "Muitas tentativas de reenvio. Aguarde um momento." }, { status: 429 });
    const id = idSchema.safeParse(params.id);
    if (!id.success) return NextResponse.json({ erro: "Entrega inválida" }, { status: 400 });
    const delivery = await retryEmailDelivery(id.data);
    if (!delivery) return NextResponse.json({ erro: "Entrega não encontrada" }, { status: 404 });
    return NextResponse.json({ sucesso: true, delivery: { status: delivery.status, attempts: delivery.attempts, errorMessage: delivery.errorMessage, sentAt: delivery.sentAt?.toISOString() ?? null } });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao repetir o envio") }, { status: 500 });
  }
}
