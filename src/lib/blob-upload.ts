"use client";

import { upload } from "@vercel/blob/client";

export async function isDirectBlobUploadEnabled(): Promise<boolean> {
  const response = await fetch("/api/blob/upload", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Não foi possível confirmar o modo de armazenamento para o upload.");
  }
  const body = await response.json();
  return body.enabled === true;
}

export async function uploadAdminFile(file: File, kind: "book" | "cover"): Promise<string> {
  console.log("[UPLOAD] Início:", kind, file.name, file.size);

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload";
  const pathname = `${kind === "book" ? "books" : "covers"}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;

  console.log("[UPLOAD] A iniciar envio para o Blob:", pathname);

  const result = await upload(pathname, file, {
    access: kind === "book" ? "private" : "public",
    handleUploadUrl: "/api/blob/upload",
    clientPayload: JSON.stringify({ kind }),
    contentType: file.type,
    multipart: kind === "book",
  });

  console.log("[UPLOAD] Envio concluído:", result.url);

  return result.url;
}

export async function verifyAdminBlobUpload(fileUrl: string, kind: "book" | "cover"): Promise<void> {
  const response = await fetch("/api/blob/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileUrl, kind }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "O ficheiro enviado não passou na validação.");
}
