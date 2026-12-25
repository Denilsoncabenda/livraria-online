import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canAuthenticatedUserReadBook } from "@/lib/book-entitlement";
import dynamicImport from "next/dynamic";

export const dynamic = "force-dynamic";

const BookReader = dynamicImport(
  () => import("@/components/BookReader").then((mod) => mod.BookReader),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium text-slate-300">
            Carregando leitor...
          </span>
        </div>
      </div>
    ),
  }
);

export default async function LerLivroPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(`/login?callbackUrl=/ler/${params.id}`);
  }

  const userRole = (session?.user as any)?.role;
  if (userRole === "ADMIN") {
    redirect(`/admin/ler/${params.id}`);
  }

  const livro = await prisma.book.findUnique({
    where: { id: params.id },
  });

  if (!livro) {
    return notFound();
  }

  let lastPageRead = 1;

  const userId = (session.user as any).id as string;
  const userBook = await prisma.userBook.findUnique({
    where: {
      userId_bookId: { userId, bookId: livro.id },
    },
    select: { lastPageRead: true },
  });

  if (userBook) {
    lastPageRead = Math.max(1, userBook.lastPageRead);
  }

  if (!(await canAuthenticatedUserReadBook(session.user as any, livro))) {
    redirect(`/livro/${livro.id}`);
  }

  return (
    <main className="fixed inset-0 z-50 bg-background overflow-hidden">
      <BookReader
        bookId={livro.id}
        title={livro.title}
        author={livro.author}
        initialPage={lastPageRead}
        totalPages={livro.pages}
        format={livro.format}
      />
    </main>
  );
}
