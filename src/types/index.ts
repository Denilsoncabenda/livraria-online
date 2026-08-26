export type BookFormat = "PDF" | "EPUB";

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  category?: string | null;
  price: number;
  format: BookFormat;
  coverUrl?: string | null;
  fileUrl: string;
  pages?: number | null;
}

export interface UserBook {
  id: string;
  userId: string;
  bookId: string;
  purchased: boolean;
  saved: boolean;
  lastPageRead: number;
  book?: Book;
}
