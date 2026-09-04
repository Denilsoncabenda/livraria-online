export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminCatalogView } from "@/components/admin/AdminCatalogView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Catálogo de Livros | Painel Admin",
};

export const revalidate = 0;

const DEFAULT_CATEGORIES = [
  "Todos",
  "Tecnologia",
  "Ficção",
  "Desenvolvimento Pessoal",
  "Negócios",
  "Filosofia",
  "Ciência",
  "Design",
];

export default async function AdminCatalogPage() {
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

  const dbCategories = Array.from(
    new Set(
      books
        .map((b) => b.category?.trim())
        .filter((c): c is string => Boolean(c && c !== "Todos"))
    )
  );

  const availableCategories = [
    "Todos",
    ...Array.from(new Set([...DEFAULT_CATEGORIES.slice(1), ...dbCategories])),
  ];

  const serializedBooks = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    description: b.description,
    category: b.category,
    price: Number(b.price),
    format: b.format,
    coverUrl: b.coverUrl,
    pages: b.pages,
    createdAt: b.createdAt.toISOString(),
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">Catálogo do Acervo</h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Explore e gerencie todos os títulos disponíveis no sistema
        </p>
      </div>

      <AdminCatalogView books={serializedBooks} availableCategories={availableCategories} />
    </main>
  );
}
