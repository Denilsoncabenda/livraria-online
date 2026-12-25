import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import { buildBookPublishedNotification, notifyActiveUsers } from "@/lib/notifications";
import {
  FileValidationError,
  buildUniqueFileName,
  deleteCreatedFileBestEffort,
  parseBookFormData,
  saveBookFile,
  saveCoverFile,
  validateUploadedFile,
  validateStoredBlobFile,
} from "@/lib/storage";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

// POST /api/admin/books -> Cadastra um novo livro com arquivo e capa
export async function POST(req: NextRequest) {
  let createdBookUrl: string | null = null;
  let createdCoverUrl: string | null = null;

  try {
    const clientInfo = extractClientInfo(req);

    // 1. Anti-CSRF
    if (!validateOrigin(req)) {
      return NextResponse.json({ erro: "Origem da requisição não permitida" }, { status: 403 });
    }

    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const adminId = (session.user as any).id;
    const adminEmail = (session.user as any).email;
    const adminName = (session.user as any).name;

    const formData = await req.formData();
    const parsedMeta = parseBookFormData(formData);
    if (!parsedMeta.success) {
      return NextResponse.json({ erro: parsedMeta.error }, { status: 400 });
    }

    const { title, author, category, price, format, description, pages } = parsedMeta.data;

    const bookFile = formData.get("bookFile") as File | null;
    const uploadedBookUrl = formData.get("bookFileUrl");
    const coverFile = formData.get("coverFile") as File | null;
    const uploadedCoverUrl = formData.get("coverFileUrl");

    if ((!bookFile || bookFile.size === 0) && typeof uploadedBookUrl !== "string") {
      return NextResponse.json(
        { erro: "Anexe o arquivo digital do livro (PDF ou EPUB)" },
        { status: 400 }
      );
    }

    // 2. Validar todos os ficheiros ANTES de gravar qualquer ficheiro em disco/Blob
    const validatedBook =
      bookFile && bookFile.size > 0
        ? await validateUploadedFile(bookFile, "book", format)
        : await validateStoredBlobFile(uploadedBookUrl as string, "book", format);
    const validatedCover =
      coverFile && coverFile.size > 0
        ? await validateUploadedFile(coverFile, "cover")
        : typeof uploadedCoverUrl === "string"
          ? await validateStoredBlobFile(uploadedCoverUrl, "cover")
          : null;

    // 3. Guardar ficheiros validados
    if (bookFile && bookFile.size > 0) {
      const uniqueBookFileName = buildUniqueFileName(bookFile.name);
      createdBookUrl = await saveBookFile(bookFile, uniqueBookFileName, validatedBook.buffer);
    } else {
      createdBookUrl = uploadedBookUrl as string;
    }

    if (coverFile && validatedCover) {
      const uniqueCoverFileName = buildUniqueFileName(coverFile.name);
      createdCoverUrl = await saveCoverFile(coverFile, uniqueCoverFileName, validatedCover.buffer);
    } else if (typeof uploadedCoverUrl === "string" && validatedCover) {
      createdCoverUrl = uploadedCoverUrl;
    }

    // 4. Criar registro no banco
    const book = await prisma.book.create({
      data: {
        title,
        author,
        category,
        price,
        format,
        description,
        pages,
        fileUrl: createdBookUrl,
        coverUrl: createdCoverUrl,
      },
    });

    // A aplicação publica todos os livros válidos assim que o registo é criado.
    // Uma falha nesta tarefa não desfaz o livro já persistido.
    await notifyActiveUsers((user) => buildBookPublishedNotification(user, book));

    // Log de auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_CREATE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      targetId: book.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { title: book.title, price: Number(book.price), format: book.format },
    });

    return NextResponse.json({ sucesso: true, book }, {
      status: 201,
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    // Rollback best-effort apenas dos ficheiros recém-criados nesta requisição
    await deleteCreatedFileBestEffort(createdBookUrl, "book");
    await deleteCreatedFileBestEffort(createdCoverUrl, "cover");

    if (error instanceof FileValidationError) {
      return NextResponse.json({ erro: error.message }, { status: 400 });
    }

    console.error("Erro ao cadastrar livro no admin:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao cadastrar livro") },
      { status: 500 }
    );
  }
}
