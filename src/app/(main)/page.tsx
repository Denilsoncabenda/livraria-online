import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { CatalogView } from "@/components/CatalogView";

export const revalidate = 0; // Dynamic server rendering

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const session = await getServerSession(authOptions);
  const query = searchParams?.q || "";

  // Busca todos os livros do banco
  const livros = await prisma.book.findMany({
    orderBy: { createdAt: "desc" },
  });

  // Se o usuário estiver autenticado, busca os IDs dos livros salvos e comprados
  let userSavedBookIds: string[] = [];
  let userPurchasedBookIds: string[] = [];

  if (session?.user) {
    const userId = (session.user as any).id;
    const userBooks = await prisma.userBook.findMany({
      where: { userId },
      select: { bookId: true, saved: true, purchased: true },
    });

    userSavedBookIds = userBooks.filter((ub) => ub.saved).map((ub) => ub.bookId);
    userPurchasedBookIds = userBooks
      .filter((ub) => ub.purchased)
      .map((ub) => ub.bookId);
  }

  // Mapeia os dados garantindo que campos Decimal virem numbers serializáveis
  const serializedBooks = livros.map((livro) => ({
    id: livro.id,
    title: livro.title,
    author: livro.author,
    description: livro.description,
    category: livro.category,
    price: Number(livro.price),
    format: livro.format,
    coverUrl: livro.coverUrl,
    pages: livro.pages,
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <CatalogView
        initialBooks={serializedBooks}
        userSavedBookIds={userSavedBookIds}
        userPurchasedBookIds={userPurchasedBookIds}
        initialQuery={query}
      />
    </main>
  );
}
