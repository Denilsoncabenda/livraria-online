import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AdminBookDetailView } from "@/components/admin/AdminBookDetailView";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const book = await prisma.book.findUnique({
    where: { id: params.id },
    select: { title: true, author: true },
  });

  if (!book) return { title: "Livro não encontrado | Admin" };
  return {
    title: `${book.title} | Detalhes Admin`,
  };
}

export default async function AdminLivroDetalhePage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const userId = (session.user as any).id;

  const livro = await prisma.book.findUnique({ where: { id: params.id } });

  if (!livro) {
    return notFound();
  }

  const normalizedCategory = livro.category?.trim() || "";

  const [userBook, savedCount, purchaseCount, relatedBooks] = await Promise.all([
    prisma.userBook.findUnique({
      where: { userId_bookId: { userId, bookId: livro.id } },
    }),
    prisma.userBook.count({ where: { bookId: livro.id, saved: true, user: { role: "USER" } } }),
    prisma.userBook.count({ where: { bookId: livro.id, purchased: true, user: { role: "USER" } } }),
    normalizedCategory
      ? prisma.book.findMany({
          where: {
            category: normalizedCategory,
            id: { not: livro.id },
          },
          take: 4,
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  const serializedBook = {
    id: livro.id,
    title: livro.title,
    author: livro.author,
    description: livro.description,
    category: livro.category,
    price: Number(livro.price),
    format: livro.format,
    coverUrl: livro.coverUrl,
    fileUrl: livro.fileUrl,
    pages: livro.pages,
    createdAt: livro.createdAt.toISOString(),
    savedCount,
    purchaseCount,
  };

  const serializedRelated = relatedBooks.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category,
    price: Number(b.price),
    format: b.format,
    coverUrl: b.coverUrl,
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <AdminBookDetailView
        book={serializedBook}
        isSavedInitial={Boolean(userBook?.saved)}
        relatedBooks={serializedRelated}
      />
    </main>
  );
}
