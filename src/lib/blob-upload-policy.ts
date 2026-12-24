export type BlobUploadKind = "book" | "cover";

export type BlobUploadPolicy = {
  kind: BlobUploadKind;
  access: "private" | "public";
  allowedContentTypes: string[];
  maximumSizeInBytes: number;
};

export function getBlobUploadPolicy(
  kind: BlobUploadKind,
  pathname: string
): BlobUploadPolicy | null {
  if (pathname.includes("..") || pathname.includes("\\")) return null;

  const prefix = kind === "book" ? "books/" : "covers/";
  if (!pathname.startsWith(prefix)) return null;
  const name = pathname.slice(prefix.length);
  if (!name || name.includes("/")) return null;

  const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  if (kind === "book" && ["pdf", "epub"].includes(extension)) {
    return {
      kind,
      access: "private",
      allowedContentTypes: ["application/pdf", "application/epub+zip"],
      maximumSizeInBytes: 50 * 1024 * 1024,
    };
  }
  if (kind === "cover" && ["jpg", "jpeg", "png", "webp"].includes(extension)) {
    return {
      kind,
      access: "public",
      allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
      maximumSizeInBytes: 5 * 1024 * 1024,
    };
  }
  return null;
}
