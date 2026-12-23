import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSafeErrorMessage } from "@/lib/security";

export const dynamic = "force-dynamic";
const querySchema = z.object({ q: z.string().trim().max(100).default("") });

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    const parsed = querySchema.safeParse({ q: new URL(req.url).searchParams.get("q") ?? "" });
    if (!parsed.success) return NextResponse.json({ erro: "Pesquisa inválida" }, { status: 400 });
    const q = parsed.data.q;
    const users = await prisma.user.findMany({
      where: { role: "USER", isActive: true, ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {}) },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: 50,
    });
    return NextResponse.json({ users });
  } catch (error) {
    return NextResponse.json({ erro: getSafeErrorMessage(error, "Erro ao carregar destinatários") }, { status: 500 });
  }
}
