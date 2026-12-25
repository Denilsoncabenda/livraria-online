/** Fields permitted in public and user-facing book metadata responses. */
export const publicBookSelect = {
  id: true,
  title: true,
  author: true,
  description: true,
  category: true,
  price: true,
  format: true,
  coverUrl: true,
  pages: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function canViewBookCatalog(isAuthenticated: boolean, catalogPublic: boolean): boolean {
  return isAuthenticated || catalogPublic;
}
