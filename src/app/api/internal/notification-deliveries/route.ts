import { NextRequest, NextResponse } from "next/server";
import { processEmailOutbox } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json({ sucesso: true, ...(await processEmailOutbox()) });
  } catch (error) {
    console.error("Erro no processador da outbox:", error);
    return NextResponse.json({ erro: "Erro ao processar a outbox" }, { status: 500 });
  }
}
