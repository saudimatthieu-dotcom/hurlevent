import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseStockFile } from "./stockFile";

// The sample file sent by Tite-Live, saved as is (Windows line endings)
const sample = readFileSync(join(__dirname, "__fixtures__", "stock-titelive.txt"), "latin1");

describe("parseStockFile", () => {
  it("reads the Tite-Live sample (CRLF)", () => {
    const { fileDate, items, invalidLines } = parseStockFile(sample);

    expect(fileDate).toBe("19/05/2022");
    expect(items).toHaveLength(10);
    expect(invalidLines).toBe(0);
    expect(items[0]).toEqual({ isbn: "3127020500772", stock: 1, price: 690 });
  });

  it("reads the same file with Unix line endings (LF)", () => {
    expect(parseStockFile(sample.replace(/\r\n/g, "\n"))).toEqual(parseStockFile(sample));
  });

  it("tolerates 'STOCK DE DU' in the header", () => {
    const content = sample.replace("STOCK DU", "STOCK DE DU");
    expect(parseStockFile(content).fileDate).toBe("19/05/2022");
  });

  it("refuses a file without the header", () => {
    const withoutHeader = sample.split("\r\n").slice(1).join("\r\n");
    expect(() => parseStockFile(withoutHeader)).toThrow("header");
  });

  it("ignores empty lines and counts broken ones", () => {
    const content = [
      "EXTRACTION STOCK DU 19/05/2022",
      "3403312702050077200010000000690",
      "",
      "34033127020500772",               // too short
      "34033127020500AB200010000000690", // letters
      "   ",
    ].join("\r\n");

    const { items, invalidLines } = parseStockFile(content);
    expect(items).toHaveLength(1);
    expect(invalidLines).toBe(2);
  });

  it("keeps the last line when an EAN appears twice", () => {
    const content = [
      "EXTRACTION STOCK DU 19/05/2022",
      "3403312702050077200010000000690",
      "3403312702050077200050000000750",
    ].join("\n");

    expect(parseStockFile(content).items).toEqual([{ isbn: "3127020500772", stock: 5, price: 750 }]);
  });
});
