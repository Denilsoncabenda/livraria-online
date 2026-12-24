import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getCachedSession } from "@/lib/auth";
import { getStoredSettings } from "@/lib/settings";
import { BookDetailView } from "@/components/BookDetailView";
import { hasUserBookPurchase } from "@/lib/book-entitlement";

export const dynamic = "force-dynamic";

export default async function LivroDetalhePage({
  params,
}: {
  params: { id: string };
}) {
  const [session, settings] = await Promise.all([
    getCachedSession(),
    getStoredSettings(),
  ]);

  const userRole = (session?.user as any)?.role;
  if (userRole === "ADMIN") {
    redirect(`/admin/livro/${params.id}`);
  }

  // Se o catálogo for privado e o visitante não estiver logado, redireciona para login
  if (!session?.user && !settings.catalogPublic) {
    redirect(`/login?callbackUrl=/livro/${params.id}`);
  }

  const livro = await prisma.book.findUnique({
    where: { id: params.id },
  });

  if (!livro) {
    return notFound();
  }

  // Verifica o status do usuário com o livro (salvo, comprou, lastPageRead)
  let isSaved = false;
  let isPurchased = false;
  let lastPageRead = 0;

  if (session?.user) {
    const userId = (session.user as any).id;
    const userBook = await prisma.userBook.findUnique({
      where: {
        userId_bookId: {
          userId,
          bookId: livro.id,
        },
      },
    });

    if (userBook) {
      isSaved = userBook.saved;
      lastPageRead = userBook.lastPageRead;
    }
    isPurchased = await hasUserBookPurchase(userId, livro.id);
  }

  // Livros relacionados da mesma categoria (excluindo o atual)
  const relatedBooks = await prisma.book.findMany({
    where: {
      category: livro.category || undefined,
      id: { not: livro.id },
    },
    take: 4,
    orderBy: { createdAt: "desc" },
  });

  const serializedBook = {
    id: livro.id,
    title: livro.title,
    author: livro.author,
    description: livro.description,
    category: livro.category,
    price: Number(livro.price),
    format: livro.format,
    coverUrl: livro.coverUrl,
    pages: livro.pages,
    createdAt: livro.createdAt.toISOString(),
  };

  const serializedRelated = relatedBooks.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    description: b.description,
    category: b.category,
    price: Number(b.price),
    format: b.format,
    coverUrl: b.coverUrl,
    pages: b.pages,
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <BookDetailView
        book={serializedBook}
        isSavedInitial={isSaved}
        isPurchasedInitial={isPurchased}
        lastPageRead={lastPageRead}
        relatedBooks={serializedRelated}
      />
    </main>
  );
}
