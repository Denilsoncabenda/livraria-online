export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminBookManager } from "@/components/AdminBookManager";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gestão de Livros | Painel Admin",
};

export const revalidate = 0;

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const books = await prisma.book.findMany({
    orderBy: { createdAt: "desc" },
  });

  const serializedBooks = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category,
    price: Number(b.price),
    format: b.format,
    pages: b.pages,
    createdAt: b.createdAt.toISOString(),
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">Gestão de Livros</h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Cadastre novos livros, gerencie o acervo digital e configure os banners da vitrine principal
        </p>
      </div>
      <AdminBookManager initialBooks={serializedBooks} />
    </main>
  );
}
