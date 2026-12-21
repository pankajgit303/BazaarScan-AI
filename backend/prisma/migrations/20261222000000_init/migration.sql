-- CreateEnum
CREATE TYPE "ScanSource" AS ENUM ('WHATSAPP', 'SIMULATOR', 'WEB');

-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "Recommendation" AS ENUM ('BUY_AND_RESELL', 'SKIP');

-- CreateEnum
CREATE TYPE "MessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('WHATSAPP', 'SIMULATOR', 'WEB');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "reportOptIn" BOOLEAN NOT NULL DEFAULT true,
    "lastChannel" "Channel" NOT NULL DEFAULT 'WHATSAPP',
    "lastInboundAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" "ScanSource" NOT NULL,
    "status" "ScanStatus" NOT NULL DEFAULT 'QUEUED',
    "costPrice" DECIMAL(12,2) NOT NULL,
    "imagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "waMessageId" TEXT,
    "productName" TEXT,
    "category" TEXT,
    "material" TEXT,
    "quality" TEXT,
    "qualityScore" INTEGER,
    "demandLevel" TEXT,
    "aiModel" TEXT,
    "aiConfidence" DOUBLE PRECISION,
    "rawAnalysis" JSONB,
    "marketPriceLow" DECIMAL(12,2),
    "marketPriceHigh" DECIMAL(12,2),
    "suggestedPrice" DECIMAL(12,2),
    "netProfit" DECIMAL(12,2),
    "marginPct" DECIMAL(6,2),
    "recommendation" "Recommendation",
    "reasoning" TEXT,
    "verdictReasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "marketingCaption" TEXT,
    "hashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "comboStrategy" TEXT,
    "isSold" BOOLEAN NOT NULL DEFAULT false,
    "soldPrice" DECIMAL(12,2),
    "soldAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "scans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "direction" "MessageDirection" NOT NULL,
    "channel" "Channel" NOT NULL,
    "body" TEXT NOT NULL,
    "imagePath" TEXT,
    "scanId" TEXT,
    "waMessageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_reports" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reportDate" DATE NOT NULL,
    "totalScans" INTEGER NOT NULL,
    "buyCount" INTEGER NOT NULL,
    "estimatedRevenue" DECIMAL(14,2) NOT NULL,
    "estimatedProfit" DECIMAL(14,2) NOT NULL,
    "soldCount" INTEGER NOT NULL,
    "realisedRevenue" DECIMAL(14,2) NOT NULL,
    "realisedProfit" DECIMAL(14,2) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "scans_waMessageId_key" ON "scans"("waMessageId");

-- CreateIndex
CREATE INDEX "scans_userId_createdAt_idx" ON "scans"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "scans_status_idx" ON "scans"("status");

-- CreateIndex
CREATE INDEX "messages_userId_createdAt_idx" ON "messages"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "daily_reports_userId_reportDate_key" ON "daily_reports"("userId", "reportDate");

-- AddForeignKey
ALTER TABLE "scans" ADD CONSTRAINT "scans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_scanId_fkey" FOREIGN KEY ("scanId") REFERENCES "scans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
