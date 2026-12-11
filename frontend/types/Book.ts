export type Book = {
  isbn: string;
  title: string;
  author: string;
  // Mongo: coverUrl?: string;
  coverUrl?: string | null; // Postgres sends null when there is no cover
  // Mongo: note?: string;
  note?: string | null; // the bookseller's comment (optional)
  photoUrl?: string | null; // the bookseller's own photo of the book (coups de cœur, from Sanity)
  // From the daily Medialog stock file. GET /catalog sends the quantity (null = not in the file),
  // GET /books/search only says yes or no
  stock?: number | null;
  inStock?: boolean;
};

export type Pick = Book & {
  // Mongo: _id: string;
  // Postgres: id: number;
  id: string; // Sanity's _id
};

export type CatalogBook = Book & {
  // Mongo: _id: string;
  id: number;
  category: string;
};
