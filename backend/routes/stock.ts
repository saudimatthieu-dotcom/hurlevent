import { timingSafeEqual } from "node:crypto";
import { Router, type RequestHandler } from "express";
import prisma from "../models/prisma";
import { requireAdmin } from "../modules/requireAdmin";
import { downloadStockFile } from "../modules/stockFtp";
import { importStock } from "../modules/importStock";

const router = Router();

// The import is started by a GitHub Action, not by a signed-in bookseller: it proves itself
// with a shared secret. timingSafeEqual so the answer time doesn't leak how much of it matched
const requireImportSecret: RequestHandler = (req, res, next) => {
  const expected = process.env.STOCK_IMPORT_SECRET;
  const given = req.get("x-import-secret");
  if (!expected || !given) {
    res.status(401).json({ result: false, error: "Not authorized" });
    return;
  }
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  // timingSafeEqual throws on different lengths, so check that first
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({ result: false, error: "Not authorized" });
    return;
  }
  next();
};

router.post("/import", requireImportSecret, async (req, res) => {
  try {
    const content = await downloadStockFile();
    const result = await importStock(content);
    res.json({ result: true, ...result });
  } catch (error) {
    // Only the message: never the file's content or the FTP credentials
    const message = error instanceof Error ? error.message : "Stock import failed";
    console.error(`Stock import failed: ${message}`);
    res.status(500).json({ result: false, error: message });
  }
});

// Same pattern as GET /reservations/:token: the admin token travels in the URL for GETs
router.get("/last-import/:token", requireAdmin, async (req, res) => {
  const lastImport = await prisma.stockImport.findFirst({ orderBy: { importedAt: "desc" } });
  res.json({ result: true, lastImport });
});

export default router;
