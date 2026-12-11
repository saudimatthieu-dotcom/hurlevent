-- CreateTable
CREATE TABLE "StockItem" (
    "isbn" TEXT NOT NULL,
    "stock" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("isbn")
);

-- CreateTable
CREATE TABLE "StockImport" (
    "id" SERIAL NOT NULL,
    "fileDate" TEXT NOT NULL,
    "lineCount" INTEGER NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockImport_pkey" PRIMARY KEY ("id")
);

