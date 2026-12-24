export const dynamic = "force-dynamic";
import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { LibraryView } from "@/components/LibraryView";
import { applyUserBookPurchaseHistory } from "@/lib/book-entitlement";

export const revalidate = 0; // Dynamic server rendering

export default async function MinhaBibliotecaPage() {
  const session = await getCachedSession();

  if (!session?.user) {
    redirect("/login?callbackUrl=/biblioteca");
  }

  const userRole = (session.user as any).role;
  if (userRole === "ADMIN") {
    redirect("/admin/biblioteca");
  }

  const userId = (session.user as any).id;
  const userName = session.user.name || "Leitor";

  const userBookRecords = await prisma.userBook.findMany({
    where: {
      userId,
      OR: [{ saved: true }, { purchased: true }],
    },
    include: {
      book: true,
    },
    orderBy: { savedAt: "desc" },
  });
  const userBooks = (await applyUserBookPurchaseHistory(userId, userBookRecords))
    .filter((item) => item.saved || item.purchased);

  const serializedItems = userBooks.map((item) => ({
    id: item.id,
    bookId: item.bookId,
    purchased: item.purchased,
    saved: item.saved,
    lastPageRead: item.lastPageRead,
    savedAt: item.savedAt.toISOString(),
    book: {
      id: item.book.id,
      title: item.book.title,
      author: item.book.author,
      description: item.book.description,
      category: item.book.category,
      price: Number(item.book.price),
      format: item.book.format,
      coverUrl: item.book.coverUrl,
      pages: item.book.pages,
    },
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <LibraryView initialItems={serializedItems} userName={userName} />
    </main>
  );
}
