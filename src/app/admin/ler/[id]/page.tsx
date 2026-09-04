import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dynamicImport from "next/dynamic";
import type { Metadata } from "next";

const BookReader = dynamicImport(
  () => import("@/components/BookReader").then((mod) => mod.BookReader),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium text-slate-300">
            Carregando leitor administrativo...
          </span>
        </div>
      </div>
    ),
  }
);

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const book = await prisma.book.findUnique({
    where: { id: params.id },
    select: { title: true },
  });

  if (!book) return { title: "Leitor | Admin" };
  return {
    title: `Lendo: ${book.title} | Admin`,
  };
}

export default async function AdminLerLivroPage({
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

  const livro = await prisma.book.findUnique({
    where: { id: params.id },
  });

  if (!livro) {
    return notFound();
  }

  let lastPageRead = 1;

  const userBook = await prisma.userBook.findUnique({
    where: {
      userId_bookId: { userId, bookId: livro.id },
    },
  });

  if (userBook) {
    lastPageRead = Math.max(1, userBook.lastPageRead);
  }

  return (
    <main className="fixed inset-0 z-50 bg-background overflow-hidden">
      <BookReader
        bookId={livro.id}
        title={livro.title}
        author={livro.author}
        fileUrl={livro.fileUrl}
        initialPage={lastPageRead}
        totalPages={livro.pages}
        format={livro.format}
        backUrl={`/admin/livro/${livro.id}`}
      />
    </main>
  );
}
