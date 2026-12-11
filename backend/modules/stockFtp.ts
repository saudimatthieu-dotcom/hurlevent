import { Writable } from "node:stream";
import { Client } from "basic-ftp";

// Fetches the daily Medialog stock file from Tite-Live's FTP.
// Kept in memory: Render has no persistent disk, and the file is a few hundred KB at most.
export async function downloadStockFile(): Promise<string> {
  const { STOCK_FTP_HOST, STOCK_FTP_USER, STOCK_FTP_PASSWORD, STOCK_FTP_PATH } = process.env;
  if (!STOCK_FTP_HOST || !STOCK_FTP_USER || !STOCK_FTP_PASSWORD || !STOCK_FTP_PATH) {
    throw new Error("Stock FTP is not configured (STOCK_FTP_* variables)");
  }

  const client = new Client(30_000);
  try {
    await client.access({
      host: STOCK_FTP_HOST,
      user: STOCK_FTP_USER,
      password: STOCK_FTP_PASSWORD,
      secure: process.env.STOCK_FTP_SECURE === "true",
    });

    const remotePath = await resolveFilePath(client, STOCK_FTP_PATH);

    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk: Buffer, encoding, callback) {
        chunks.push(chunk);
        callback();
      },
    });
    await client.downloadTo(sink, remotePath);

    // Medialog runs on Windows: latin1 is the safe guess. Only the header holds text, the rest is digits
    return Buffer.concat(chunks).toString("latin1");
  } finally {
    client.close();
  }
}

// We don't know yet whether Tite-Live uses a fixed file name or one file per day.
// STOCK_FTP_PATH can be either: a file, or a folder (then the newest file in it is used).
async function resolveFilePath(client: Client, path: string): Promise<string> {
  try {
    await client.cd(path);
  } catch {
    return path; // not a folder: it's the file itself
  }

  const files = (await client.list()).filter((entry) => entry.isFile);
  if (files.length === 0) {
    throw new Error("Stock FTP folder is empty");
  }

  // modifiedAt is missing on servers without MLSD: ask each file's date with MDTM instead.
  // One at a time: an FTP connection can't run two commands at once
  let newest = { name: files[0].name, time: -1 };
  for (const file of files) {
    const date = file.modifiedAt ?? (await client.lastMod(file.name).catch(() => new Date(0)));
    if (date.getTime() > newest.time) {
      newest = { name: file.name, time: date.getTime() };
    }
  }
  return newest.name; // relative to the folder we just moved into
}
