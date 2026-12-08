-- CreateEnum
CREATE TYPE "PlanPaymentStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED');

-- CreateTable
CREATE TABLE "PlanPayment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "initiatedById" UUID,
    "reference" TEXT NOT NULL,
    "status" "PlanPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "months" INTEGER NOT NULL,
    "priceUsd" DECIMAL(10,2) NOT NULL,
    "chargeAmount" INTEGER NOT NULL,
    "chargeCurrency" TEXT NOT NULL,
    "paystackId" TEXT,
    "channel" TEXT,
    "paidAt" TIMESTAMP(3),
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlanPayment_reference_key" ON "PlanPayment"("reference");

-- CreateIndex
CREATE INDEX "PlanPayment_organizationId_createdAt_idx" ON "PlanPayment"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "PlanPayment" ADD CONSTRAINT "PlanPayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

