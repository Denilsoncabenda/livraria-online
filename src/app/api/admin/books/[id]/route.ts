import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateOrigin, getSafeErrorMessage } from "@/lib/security";
import { logAudit, extractClientInfo } from "@/lib/audit-log";
import {
  FileValidationError,
  buildUniqueFileName,
  deleteCreatedFileBestEffort,
  deleteStoredFileIfUnreferenced,
  parseBookFormData,
  saveBookFile,
  saveCoverFile,
  validateUploadedFile,
  validateStoredBlobFile,
} from "@/lib/storage";

// Força execução dinâmica em runtime — nunca pré-renderiza durante o build
export const dynamic = "force-dynamic";

// GET /api/admin/books/[id] -> Retorna os dados completos de um livro para edição
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ erro: "Não autorizado" }, { status: 403 });
    }

    const book = await prisma.book.findUnique({
      where: { id: params.id },
    });

    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ...book,
      price: Number(book.price),
    }, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao buscar livro") },
      { status: 500 }
    );
  }
}

// PUT /api/admin/books/[id] -> Atualiza um livro existente
export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  let newlyUploadedBookUrl: string | null = null;
  let newlyUploadedCoverUrl: string | null = null;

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

    const existingBook = await prisma.book.findUnique({
      where: { id: params.id },
    });

    if (!existingBook) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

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
    const removeCover = formData.get("removeCover") === "true";

    // 2. Validar novos ficheiros ANTES de gravar qualquer ficheiro
    const validatedBook =
      bookFile && bookFile.size > 0
        ? await validateUploadedFile(bookFile, "book", format)
        : typeof uploadedBookUrl === "string"
          ? await validateStoredBlobFile(uploadedBookUrl, "book", format)
          : null;

    const validatedCover =
      !removeCover && coverFile && coverFile.size > 0
        ? await validateUploadedFile(coverFile, "cover")
        : !removeCover && typeof uploadedCoverUrl === "string"
          ? await validateStoredBlobFile(uploadedCoverUrl, "cover")
          : null;

    // 3. Guardar novos ficheiros
    let fileUrl = existingBook.fileUrl;
    if (bookFile && validatedBook) {
      const uniqueBookFileName = buildUniqueFileName(bookFile.name);
      newlyUploadedBookUrl = await saveBookFile(
        bookFile,
        uniqueBookFileName,
        validatedBook.buffer
      );
      fileUrl = newlyUploadedBookUrl;
    } else if (typeof uploadedBookUrl === "string" && validatedBook) {
      newlyUploadedBookUrl = uploadedBookUrl;
      fileUrl = uploadedBookUrl;
    }

    let coverUrl = existingBook.coverUrl;
    if (removeCover) {
      coverUrl = null;
    } else if (coverFile && validatedCover) {
      const uniqueCoverFileName = buildUniqueFileName(coverFile.name);
      newlyUploadedCoverUrl = await saveCoverFile(
        coverFile,
        uniqueCoverFileName,
        validatedCover.buffer
      );
      coverUrl = newlyUploadedCoverUrl;
    } else if (typeof uploadedCoverUrl === "string" && validatedCover) {
      newlyUploadedCoverUrl = uploadedCoverUrl;
      coverUrl = uploadedCoverUrl;
    }

    // 4. Persistir atualização na BD antes de apagar ficheiros antigos
    const updatedBook = await prisma.book.update({
      where: { id: params.id },
      data: {
        title,
        author,
        category,
        price,
        format,
        description,
        pages,
        fileUrl,
        coverUrl,
      },
    });

    // 5. Limpeza segura dos ficheiros antigos substituídos/removidos (somente após BD confirmar)
    if (existingBook.fileUrl && existingBook.fileUrl !== updatedBook.fileUrl) {
      await deleteStoredFileIfUnreferenced(existingBook.fileUrl, "book");
    }
    if (existingBook.coverUrl && existingBook.coverUrl !== updatedBook.coverUrl) {
      await deleteStoredFileIfUnreferenced(existingBook.coverUrl, "cover");
    }

    // Log de auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_UPDATE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      targetId: params.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: {
        previousTitle: existingBook.title,
        newTitle: title,
        newPrice: price,
        fileUpdated: fileUrl !== existingBook.fileUrl,
      },
    });

    return NextResponse.json({ sucesso: true, book: updatedBook }, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    // Rollback best-effort apenas dos ficheiros recém-enviados nesta requisição
    await deleteCreatedFileBestEffort(newlyUploadedBookUrl, "book");
    await deleteCreatedFileBestEffort(newlyUploadedCoverUrl, "cover");

    if (error instanceof FileValidationError) {
      return NextResponse.json({ erro: error.message }, { status: 400 });
    }

    console.error("Erro ao atualizar livro:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao atualizar livro") },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/books/[id] -> Remove o livro
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const book = await prisma.book.findUnique({
      where: { id: params.id },
      select: { id: true, title: true, fileUrl: true, coverUrl: true },
    });

    if (!book) {
      return NextResponse.json({ erro: "Livro não encontrado" }, { status: 404 });
    }

    await prisma.book.delete({
      where: { id: params.id },
    });

    // Limpeza segura após confirmação da exclusão na BD
    await deleteStoredFileIfUnreferenced(book.fileUrl, "book");
    await deleteStoredFileIfUnreferenced(book.coverUrl, "cover");

    // Log de auditoria
    logAudit({
      timestamp: new Date().toISOString(),
      action: "BOOK_DELETE",
      userId: adminId,
      userEmail: adminEmail,
      userName: adminName,
      role: "ADMIN",
      targetId: params.id,
      ip: clientInfo.ip,
      device: clientInfo.device,
      location: clientInfo.location,
      userAgent: clientInfo.userAgent,
      details: { title: book.title },
    });

    return NextResponse.json({ sucesso: true });
  } catch (error: any) {
    console.error("Erro ao excluir livro:", error);
    return NextResponse.json(
      { erro: getSafeErrorMessage(error, "Erro ao excluir livro") },
      { status: 500 }
    );
  }
}
