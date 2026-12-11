import "dotenv/config";
import { readFileSync } from "node:fs";
import prisma from "../models/prisma";
import { importStock } from "../modules/importStock";

// For development: imports a local stock file, without the FTP
async function run() {
  const [path] = process.argv.slice(2);
  if (!path) {
    console.log("Usage: npx tsx scripts/importStock.ts path/to/stock-file.txt");
    return;
  }

  try {
    // latin1, like the FTP download: Medialog writes Windows files
    const result = await importStock(readFileSync(path, "latin1"));
    console.log(`File of ${result.fileDate}: ${result.imported} books imported, ${result.invalidLines} invalid lines`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

run();
