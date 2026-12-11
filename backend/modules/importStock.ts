import prisma from "../models/prisma";
import { parseStockFile } from "./stockFile";

// The Tite-Live description calls the file "stock à l'instant T": a full picture of the shop.
// If so, a book missing from today's file has left the shelves and goes back to 0.
// TO CONFIRM with Tite-Live: if their file only lists books with stock > 0, keep true;
// if it only lists books that moved, set false (missing books then keep their last stock).
const TREAT_FILE_AS_FULL_STOCK = true;

// Above this share of unreadable lines, the file is probably broken: refuse it
const MAX_INVALID_RATIO = 0.1;

// Rows per INSERT: thousands of books in one statement would be fine for Postgres,
// but smaller batches keep each query quick on a free hosted database
const BATCH_SIZE = 1000;

export type ImportResult = {
  fileDate: string;
  imported: number;
  invalidLines: number;
};

export async function importStock(content: string): Promise<ImportResult> {
  const { fileDate, items, invalidLines } = parseStockFile(content);

  // Safety checks before any write: a failed download or a half-written file
  // must never put the whole site's stock to zero
  if (items.length === 0) {
    throw new Error("Stock file has no valid line");
  }
  if (invalidLines / (items.length + invalidLines) > MAX_INVALID_RATIO) {
    throw new Error(`Stock file has too many invalid lines (${invalidLines})`);
  }

  const isbns = items.map((item) => item.isbn);

  // One transaction: the site shows either yesterday's stock or today's, never half of each
  await prisma.$transaction(
    async (tx) => {
      for (let start = 0; start < items.length; start += BATCH_SIZE) {
        const batch = items.slice(start, start + BATCH_SIZE);
        // One upsert per batch instead of one per book: a few queries instead of thousands.
        // unnest turns the three arrays into rows (isbn, stock, price)
        await tx.$executeRaw`
          INSERT INTO "StockItem" ("isbn", "stock", "price", "updatedAt")
          SELECT isbn, stock, price, NOW()
          FROM unnest(
            ${batch.map((item) => item.isbn)}::text[],
            ${batch.map((item) => item.stock)}::int[],
            ${batch.map((item) => item.price)}::int[]
          ) AS rows(isbn, stock, price)
          ON CONFLICT ("isbn") DO UPDATE
          SET "stock" = EXCLUDED."stock", "price" = EXCLUDED."price", "updatedAt" = NOW()`;
      }

      if (TREAT_FILE_AS_FULL_STOCK) {
        // An array parameter, not notIn: Postgres caps a query at 65,535 parameters
        await tx.$executeRaw`
          UPDATE "StockItem" SET "stock" = 0, "updatedAt" = NOW()
          WHERE "stock" <> 0 AND NOT ("isbn" = ANY(${isbns}::text[]))`;
      }

      await tx.stockImport.create({ data: { fileDate, lineCount: items.length } });
    },
    // The default 5 s is short for a few thousand rows on a database that may be waking up
    { timeout: 60_000, maxWait: 20_000 }
  );

  return { fileDate, imported: items.length, invalidLines };
}
