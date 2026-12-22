export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { AdminOrdersView } from "@/components/admin/AdminOrdersView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pedidos e Vendas | Painel Admin",
  description: "Gestão de pedidos, confirmação de pagamentos, reembolsos e histórico comercial",
};

export const revalidate = 0;

export default async function AdminPedidosPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">
          Pedidos e Vendas
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Acompanhe pedidos de compra, confirme pagamentos pendentes, consulte históricos e gira cancelamentos ou reembolsos
        </p>
      </div>

      <AdminOrdersView />
    </main>
  );
}
