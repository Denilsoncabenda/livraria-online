export const dynamic = "force-dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { LibraryView } from "@/components/LibraryView";

export const revalidate = 0; // Dynamic server rendering

export default async function MinhaBibliotecaPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/biblioteca");
  }

  const userRole = (session.user as any).role;
  if (userRole === "ADMIN") {
    redirect("/admin/biblioteca");
  }

  const userId = (session.user as any).id;
  const userName = session.user.name || "Leitor";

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
