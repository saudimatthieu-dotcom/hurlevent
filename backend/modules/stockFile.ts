// Reads the daily stock file that Medialog (the shop's till software, by Tite-Live) drops on the FTP.
// Pure function, no network and no database: that's what the tests cover.

export type StockLine = {
  isbn: string;
  stock: number;
  price: number; // in cents
};

export type ParsedStockFile = {
  fileDate: string;
  items: StockLine[];
  invalidLines: number;
};

// "EXTRACTION STOCK DU 19/05/2022". The "DE" is tolerated in case a Medialog version writes "STOCK DE DU"
const HEADER = /EXTRACTION STOCK (?:DE )?DU (\d{2}\/\d{2}\/\d{4})/;

// Fixed width, no separator: shop number (4), EAN13 (13), quantity (4), price in cents (10) = 31 digits
const LINE = /^\d{31}$/;

export function parseStockFile(content: string): ParsedStockFile {
  // Tite-Live files are probably Windows (CRLF), but nothing guarantees it
  const lines = content.split(/\r?\n/);

  const header = lines[0]?.match(HEADER);
  if (!header) {
    throw new Error("Stock file has no 'EXTRACTION STOCK DU' header");
  }

  // A Map keyed by ISBN: if an EAN appears twice, the last line wins
  const byIsbn = new Map<string, StockLine>();
  let invalidLines = 0;

  for (const raw of lines.slice(1)) {
    const line = raw.trim();
    if (line === "") {
      continue;
    }
    if (!LINE.test(line)) {
      invalidLines++;
      continue;
    }
    const isbn = line.slice(4, 17);
    byIsbn.set(isbn, {
      isbn,
      stock: Number(line.slice(17, 21)),
      price: Number(line.slice(21, 31)),
    });
  }

  return { fileDate: header[1], items: [...byIsbn.values()], invalidLines };
}
