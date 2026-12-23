export const dynamic = "force-dynamic";
import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReportColumns as Receipt, OpenBook as BookOpen, Clock, CheckCircle as CheckCircle2, XmarkCircle as XCircle } from "iconoir-react";
import { formatCurrency } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meus Pedidos | Livraria Online",
};

const ORDER_STATUS_PT: Record<string, string> = {
  PENDING: "Pagamento Pendente",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  REFUNDED: "Reembolsado",
};

export default async function ClientOrdersPage() {
  const session = await getCachedSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/pedidos");
  }

  const userRole = (session.user as any).role;
  if (userRole === "ADMIN") {
    redirect("/admin/pedidos");
  }

  const userId = (session.user as any).id as string;

  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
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
  });

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Meus Pedidos</h1>
          <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
            Acompanhe o estado dos seus pedidos e a disponibilização dos livros na sua biblioteca
          </p>
        </div>
        <Link href="/biblioteca">
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl text-xs">
            <BookOpen className="h-4 w-4" />
            Ir para Minha Biblioteca
          </Button>
        </Link>
      </div>

      {orders.length === 0 ? (
        <Card className="rounded-2xl border-dashed border-2 border-border p-10 text-center">
          <div className="max-w-md mx-auto space-y-3">
            <Receipt className="h-10 w-10 text-muted-foreground/60 mx-auto" />
            <h2 className="font-display text-lg font-bold text-foreground">Ainda não efectuou pedidos</h2>
            <p className="text-xs text-muted-foreground">
              Explore o catálogo digital e seleccione um livro para iniciar a sua leitura.
            </p>
            <Link href="/catalogo">
              <Button size="sm" className="rounded-xl text-xs font-semibold">
                Explorar Catálogo
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isCompleted = order.status === "COMPLETED" && order.paymentStatus === "PAID";
            const isPending = order.status === "PENDING";
            return (
              <Card key={order.id} className="rounded-2xl border-border bg-card">
                <CardHeader className="pb-3 border-b border-border/50 flex flex-row flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <CardTitle className="font-mono text-sm font-bold text-foreground">
                      {order.orderNumber}
                    </CardTitle>
                    <p className="text-[11px] text-muted-foreground">
                      Registado em {new Date(order.createdAt).toLocaleString("pt-PT")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isCompleted ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        {ORDER_STATUS_PT[order.status]}
                      </Badge>
                    ) : isPending ? (
                      <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] gap-1">
                        <Clock className="h-3 w-3" />
                        {ORDER_STATUS_PT[order.status]}
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-[10px] gap-1">
                        <XCircle className="h-3 w-3" />
                        {ORDER_STATUS_PT[order.status] || order.status}
                      </Badge>
                    )}
                    <span className="font-mono text-sm font-bold text-accent">
                      {Number(order.totalAmount) === 0
                        ? "Grátis"
                        : formatCurrency(Number(order.totalAmount), order.currency)}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-4 space-y-2.5">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-border/40"
                    >
                      <Link
                        href={`/livro/${item.bookId}`}
                        className="font-medium text-foreground hover:text-primary hover:underline truncate pr-3"
                      >
                        {item.bookTitle}
                      </Link>
                      <span className="font-mono text-muted-foreground shrink-0">
                        {Number(item.unitPrice) === 0
                          ? "Grátis"
                          : formatCurrency(Number(item.unitPrice), order.currency)}
                      </span>
                    </div>
                  ))}

                  {isPending && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-1">
                      Os livros deste pedido ficarão disponíveis na sua biblioteca após confirmação do pagamento.
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
