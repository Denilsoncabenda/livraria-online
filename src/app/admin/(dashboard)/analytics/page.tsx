export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminAnalyticsView } from "@/components/admin/AdminAnalyticsView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Análises & Métricas | Painel Admin",
};

export const revalidate = 0;

export default async function AdminAnalyticsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  // ── Coleta de Métricas Reais (Receita baseada em OrderItem.unitPrice de pedidos PAID/COMPLETED) ──
  const [
    totalBooks,
    totalUsers,
    allUserBooks,
    allBooks,
    allOrders,
    paidOrderItems,
  ] = await Promise.all([
    prisma.book.count(),
    prisma.user.count({ where: { role: "USER" } }),
    prisma.userBook.findMany({
      where: {
        user: { role: "USER" },
      },
      include: { book: { select: { id: true, title: true, author: true } } },
    }),
    prisma.book.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        author: true,
        category: true,
        price: true,
        format: true,
        coverUrl: true,
        createdAt: true,
      },
    }),
    prisma.order.findMany({
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        totalAmount: true,
      },
    }),
    prisma.orderItem.findMany({
      where: {
        order: {
          status: "COMPLETED",
          paymentStatus: "PAID",
        },
      },
      select: {
        bookId: true,
        bookTitle: true,
        unitPrice: true,
        book: {
          select: {
            author: true,
            category: true,
          },
        },
      },
    }),
  ]);

  const paidOrders = allOrders.filter(
    (o) => o.status === "COMPLETED" && o.paymentStatus === "PAID"
  );
  const pendingOrders = allOrders.filter((o) => o.status === "PENDING");
  const cancelledOrRefundedOrders = allOrders.filter(
    (o) => o.status === "CANCELLED" || o.status === "REFUNDED"
  );

  // Receita histórica confirmada via OrderItem.unitPrice (nunca pelo preço actual do livro)
  const totalRevenue = paidOrderItems.reduce(
    (acc, item) => acc + Number(item.unitPrice),
    0
  );
  const pendingAmount = pendingOrders.reduce(
    (acc, o) => acc + Number(o.totalAmount),
    0
  );
  const cancelledOrRefundedAmount = cancelledOrRefundedOrders.reduce(
    (acc, o) => acc + Number(o.totalAmount),
    0
  );

  const totalPurchases = paidOrders.length;
  const totalSaved = allUserBooks.filter((ub) => ub.saved && !ub.purchased).length;
  const legacyAcquisitionsCount = allUserBooks.filter((ub) => ub.purchased).length;

  // Livros mais vendidos (baseado em OrderItems de pedidos pagos e concluídos)
  const purchaseCounts: Record<
    string,
    { title: string; author: string; category: string | null; price: number; count: number }
  > = {};
  for (const item of paidOrderItems) {
    if (!purchaseCounts[item.bookId]) {
      purchaseCounts[item.bookId] = {
        title: item.bookTitle,
        author: item.book.author,
        category: item.book.category,
        price: Number(item.unitPrice),
        count: 0,
      };
    }
    purchaseCounts[item.bookId].count++;
  }

  const topPurchased = Object.entries(purchaseCounts)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 8)
    .map(([id, data]) => ({ id, ...data }));

  // Livros mais salvos
  const savedCounts: Record<string, { title: string; author: string; count: number }> = {};
  allUserBooks
    .filter((ub) => ub.saved)
    .forEach((ub) => {
      const id = ub.book.id;
      if (!savedCounts[id]) {
        savedCounts[id] = { title: ub.book.title, author: ub.book.author, count: 0 };
      }
      savedCounts[id].count++;
    });

  const topSaved = Object.entries(savedCounts)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 8)
    .map(([id, data]) => ({ id, ...data }));

  // Distribuição por categorias
  const categoryCounts: Record<string, number> = {};
  allBooks.forEach((b) => {
    const cat = b.category || "Geral";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  const categoryData = Object.entries(categoryCounts)
    .sort(([, a], [, b]) => b - a)
    .map(([name, count]) => ({ name, count }));

  const recentBooks = allBooks.slice(0, 5).map((b) => ({
    ...b,
    price: Number(b.price),
    createdAt: b.createdAt.toISOString(),
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">
          Análises &amp; Métricas
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Acompanhe a receita confirmada, pedidos pendentes/cancelados, livros mais vendidos e engajamento
        </p>
      </div>

      <AdminAnalyticsView
        totalBooks={totalBooks}
        totalUsers={totalUsers}
        totalPurchases={totalPurchases}
        totalSaved={totalSaved}
        totalRevenue={totalRevenue}
        pendingOrdersCount={pendingOrders.length}
        pendingAmount={pendingAmount}
        cancelledOrRefundedCount={cancelledOrRefundedOrders.length}
        cancelledOrRefundedAmount={cancelledOrRefundedAmount}
        legacyAcquisitionsCount={legacyAcquisitionsCount}
        topPurchased={topPurchased}
        topSaved={topSaved}
        categoryData={categoryData}
        recentBooks={recentBooks}
      />
    </main>
  );
}
