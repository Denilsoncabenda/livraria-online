export const dynamic = "force-dynamic";
import { prisma } from "@/lib/prisma";
import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CatalogView } from "@/components/CatalogView";
import { getStoredBanners } from "@/lib/banners";
import { getStoredSettings } from "@/lib/settings";
import { applyUserBookPurchaseHistory } from "@/lib/book-entitlement";

export const revalidate = 0; // Dynamic server rendering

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

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { q?: string; view?: string };
}) {
  const [session, settings] = await Promise.all([
    getCachedSession(),
    getStoredSettings(),
  ]);

  // Se o catálogo for privado e o visitante não estiver logado, redireciona para login
  if (!session?.user && !settings.catalogPublic) {
    redirect("/login");
  }

  // Redirecionamento inteligente: se o usuário já estiver logado e entrar em localhost:3000,
  // vai direto para o seu ambiente específico (Admin -> /admin, Leitor -> /biblioteca),
  // a menos que esteja fazendo uma busca (?q=) ou navegando pelo catálogo (?view=catalog).
  if (session?.user && !searchParams?.q && searchParams?.view !== "catalog") {
    const role = (session.user as any).role;
    if (role === "ADMIN") {
      redirect("/admin");
    } else {
      redirect("/biblioteca");
    }
  }

  const query = searchParams?.q || "";

  const userId = session?.user ? (session.user as any).id : null;

  const [livros, userBooks, heroSlides] = await Promise.all([
    prisma.book.findMany({
      orderBy: { createdAt: "desc" },
    }),
    userId
      ? prisma.userBook.findMany({
          where: { userId },
          select: { bookId: true, saved: true, purchased: true },
        })
      : Promise.resolve([]),
    getStoredBanners(),
  ]);

  // Extrai todas as categorias dinamicamente
  const dbCategories = Array.from(
    new Set(
      livros
        .map((l) => l.category?.trim())
        .filter((c): c is string => Boolean(c && c !== "Todos"))
    )
  );

  const allCategories = [
    "Todos",
    ...Array.from(new Set([...DEFAULT_CATEGORIES.slice(1), ...dbCategories])),
  ];

  const effectiveUserBooks = userId
    ? await applyUserBookPurchaseHistory(userId, userBooks)
    : userBooks;
  const userSavedBookIds = effectiveUserBooks
    .filter((ub) => ub.saved)
    .map((ub) => ub.bookId);
  const userPurchasedBookIds = effectiveUserBooks
    .filter((ub) => ub.purchased)
    .map((ub) => ub.bookId);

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
        availableCategories={allCategories}
        initialSlides={heroSlides}
      />
    </main>
  );
}
