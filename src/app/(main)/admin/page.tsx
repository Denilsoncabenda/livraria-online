import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminBookManager } from "@/components/AdminBookManager";

export const revalidate = 0; // Dynamic server rendering

export default async function AdminPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }

  const userRole = (session.user as any).role;
  if (userRole !== "ADMIN") {
    // Redireciona usuários sem privilégio de administrador
    redirect("/");
  }

  const books = await prisma.book.findMany({
    orderBy: { createdAt: "desc" },
  });

  const serializedBooks = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category,
    price: Number(b.price),
    format: b.format,
    pages: b.pages,
    createdAt: b.createdAt.toISOString(),
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <AdminBookManager initialBooks={serializedBooks} />
    </main>
  );
}
