export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminLibraryView } from "@/components/admin/AdminLibraryView";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Minha Biblioteca | Painel Admin",
};

export const revalidate = 0;

export default async function AdminBibliotecaPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/admin/login");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    redirect("/biblioteca");
  }

  const userId = (session.user as any).id;

  const userBooks = await prisma.userBook.findMany({
    where: {
      userId,
      OR: [{ saved: true }, { purchased: true }],
    },
    include: {
      book: true,
    },
    orderBy: { savedAt: "desc" },
  });

  const serializedItems = userBooks.map((ub) => ({
    id: ub.id,
    bookId: ub.bookId,
    title: ub.book.title,
    author: ub.book.author,
    category: ub.book.category,
    price: Number(ub.book.price),
    format: ub.book.format,
    coverUrl: ub.book.coverUrl,
    pages: ub.book.pages,
    lastPageRead: ub.lastPageRead,
    purchased: ub.purchased,
    savedAt: ub.savedAt.toISOString(),
  }));

  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-foreground">Minha Biblioteca</h1>
        <p className="text-xs sm:text-sm text-muted-foreground font-sans mt-1">
          Acesse seus livros salvos, continue suas leituras e acompanhe seu progresso
        </p>
      </div>

      <AdminLibraryView initialItems={serializedItems} />
    </main>
  );
}
