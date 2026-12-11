import { readFileSync } from "node:fs";
import { join } from "node:path";

// A fake Prisma: these tests check what gets written, without a database
const tx = {
  $executeRaw: jest.fn(),
  stockImport: { create: jest.fn() },
};
const mockPrisma = {
  $transaction: jest.fn(async (callback: (client: typeof tx) => Promise<void>) => callback(tx)),
};
// jest.mock is moved above the consts: a getter reads mockPrisma only once the test runs
jest.mock("../models/prisma", () => ({
  __esModule: true,
  get default() {
    return mockPrisma;
  },
}));

import { importStock } from "./importStock";

const sample = readFileSync(join(__dirname, "__fixtures__", "stock-titelive.txt"), "latin1");
const HEADER = "EXTRACTION STOCK DU 19/05/2022";

beforeEach(() => {
  jest.clearAllMocks();
});

describe("importStock", () => {
  it("imports the sample in one transaction and records the import", async () => {
    expect(await importStock(sample)).toEqual({ fileDate: "19/05/2022", imported: 10, invalidLines: 0 });

    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    // One upsert batch + the reset of books missing from the file
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(tx.stockImport.create).toHaveBeenCalledWith({ data: { fileDate: "19/05/2022", lineCount: 10 } });
  });

  it("refuses a file with only the header, and writes nothing", async () => {
    await expect(importStock(`${HEADER}\r\n`)).rejects.toThrow("no valid line");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("refuses a file without header, and writes nothing", async () => {
    await expect(importStock("3403312702050077200010000000690")).rejects.toThrow("header");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it("accepts a few broken lines (10 % or less)", async () => {
    const lines = sample.trimEnd().split("\r\n"); // header + 10 valid lines
    const content = [...lines, "BROKEN"].join("\r\n"); // 1 broken out of 11 = 9 %

    expect(await importStock(content)).toMatchObject({ imported: 10, invalidLines: 1 });
  });

  it("refuses a file with more than 10 % broken lines, and writes nothing", async () => {
    const lines = sample.trimEnd().split("\r\n");
    const content = [...lines, "BROKEN", "1234"].join("\r\n"); // 2 broken out of 12 = 17 %

    await expect(importStock(content)).rejects.toThrow("too many invalid lines");
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });
});
