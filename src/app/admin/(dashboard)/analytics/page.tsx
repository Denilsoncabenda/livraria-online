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

  // ── Coleta de Métricas do Banco de Dados ──
  const [
    totalBooks,
    totalUsers,
    allUserBooks,
    allBooks,
  ] = await Promise.all([
    prisma.book.count(),
    prisma.user.count({ where: { role: "USER" } }),
    prisma.userBook.findMany({
      where: {
        user: {
          role: "USER",
        },
      },
      include: { book: { select: { id: true, title: true, author: true, category: true, price: true } } },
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
  ]);

  const totalPurchases = allUserBooks.filter((ub) => ub.purchased).length;
  const totalSaved = allUserBooks.filter((ub) => ub.saved && !ub.purchased).length;

  // Receita total estimada
  const totalRevenue = allUserBooks
    .filter((ub) => ub.purchased)
    .reduce((acc, ub) => acc + Number(ub.book.price), 0);

  // Livros mais comprados
  const purchaseCounts: Record<string, { title: string; author: string; category: string | null; price: number; count: number }> = {};
  allUserBooks
    .filter((ub) => ub.purchased)
    .forEach((ub) => {
      const id = ub.book.id;
      if (!purchaseCounts[id]) {
        purchaseCounts[id] = {
          title: ub.book.title,
          author: ub.book.author,
          category: ub.book.category,
          price: Number(ub.book.price),
          count: 0,
        };
      }
      purchaseCounts[id].count++;
    });

  const topPurchased = Object.entries(purchaseCounts)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 8)
    .map(([id, data]) => ({ id, ...data }));

  // Livros mais salvos / favoritados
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

  // Livros recentes
  const recentBooks = allBooks.slice(0, 5).map((b) => ({
    ...b,
    price: Number(b.price),
    createdAt: b.createdAt.toISOString(),
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">Análises & Métricas</h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Acompanhe o faturamento, livros mais lidos e comprados, engajamento e métricas de desempenho
        </p>
      </div>

      <AdminAnalyticsView
        totalBooks={totalBooks}
        totalUsers={totalUsers}
        totalPurchases={totalPurchases}
        totalSaved={totalSaved}
        totalRevenue={totalRevenue}
        topPurchased={topPurchased}
        topSaved={topSaved}
        categoryData={categoryData}
        recentBooks={recentBooks}
      />
    </main>
  );
}
