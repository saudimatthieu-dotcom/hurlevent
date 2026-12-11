// One daily import of the Medialog stock file (GET /stock/last-import/:token)
export type StockImport = {
  id: number;
  fileDate: string; // as written in the file: "19/05/2022"
  lineCount: number;
  importedAt: string; // ISO date, JSON has no Date type
};
