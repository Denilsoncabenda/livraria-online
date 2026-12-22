import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getAuditLogs, clearAuditLogs, logAdminAction, createAuditEntry } from "@/lib/audit-log";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

// GET /api/admin/audit-logs -> Retorna os logs de auditoria para o painel admin
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const logs = await getAuditLogs();
    return NextResponse.json({ logs });
  } catch (error: any) {
    console.error("Erro ao buscar logs de auditoria:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao carregar logs de auditoria") },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/audit-logs -> Limpa os logs de auditoria
export async function DELETE(req: NextRequest) {
  try {
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const adminId = (session.user as any).id;
    const adminEmail = (session.user as any).email;

    await clearAuditLogs();

    // Regista que os logs foram limpos
    await logAdminAction(
      createAuditEntry(adminId, "AUDIT_LOGS_CLEARED", {
        adminEmail,
        details: { action: "CLEAR_AUDIT_LOGS", clearedAt: new Date().toISOString() },
      })
    );

    return NextResponse.json({ sucesso: true, message: "Logs de auditoria limpos com sucesso" });
  } catch (error: any) {
    console.error("Erro ao limpar logs de auditoria:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao limpar logs de auditoria") },
      { status: 500 }
    );
  }
}
