import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { processEmailOutbox } from "@/lib/notifications";
import { getSafeErrorMessage, validateOrigin } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    if (!validateOrigin(req)) return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const limit = rateLimit(`notification-outbox:${(session.user as any).id}`, { max: 4, windowMs: 60_000, blockDurationMs: 60_000 });
    if (!limit.success) return NextResponse.json({ erro: "O processador foi executado recentemente. Aguarde um momento." }, { status: 429 });
    return NextResponse.json({ sucesso: true, ...(await processEmailOutbox()) });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao processar e-mails") }, { status: 500 });
  }
}
