import Image from "next/image";
import { useState } from "react";
import styles from "@/styles/BookCard.module.css";
import type { Book } from "@/types/Book";
import { useTranslation } from "@/utils/i18n";

type BookCardProps = {
  book: Book;
  onReserve?: (book: Book) => void;
};

function coverSources(book: Book): string[] {
  const sources: string[] = [];
  // The bookseller's own photo (coups de cœur, uploaded in Sanity) comes first
  if (book.photoUrl) {
    sources.push(book.photoUrl);
  }
  // default=false makes Open Library answer 404 instead of a blank image when it has no cover
  sources.push(`https://covers.openlibrary.org/b/isbn/${book.isbn}-M.jpg?default=false`);
  if (book.coverUrl) {
    sources.push(book.coverUrl);
  }
  return sources;
}

export default function BookCard({ book, onReserve }: BookCardProps) {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const cover = coverSources(book)[attempt];
  // Nothing is shown when the book isn't on the shelves: the page already says "nous le commandons pour vous"
  const inStore = book.inStock === true || (book.stock ?? 0) > 0;

  return (
    <article className={styles.card}>
      {cover ? (
        <Image
          src={cover}
          alt={t.bookCard.coverAlt(book.title)}
          width={180}
          height={270}
          className={styles.cover}
          onError={() => setAttempt(attempt + 1)}
        />
      ) : (
        <div className={styles.placeholder} aria-hidden="true">
          <span>{book.title}</span>
        </div>
      )}
      <h3 className={styles.title}>{book.title}</h3>
      <p className={styles.author}>{book.author}</p>
      {inStore && <p className={styles.inStore}>{t.bookCard.inStore}</p>}
      {book.note && <p className={styles.note}>{t.bookCard.note(book.note)}</p>}
      {onReserve && (
        <button className={styles.reserveButton} onClick={() => onReserve(book)}>
          {t.bookCard.reserve}
        </button>
      )}
    </article>
  );
}
