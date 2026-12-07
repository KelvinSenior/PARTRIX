-- CreateEnum
CREATE TYPE "WorkspacePlan" AS ENUM ('FREE', 'PRO');

-- CreateEnum
CREATE TYPE "PlanSource" AS ENUM ('MANUAL', 'PAYSTACK', 'PLAY');

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "plan" "WorkspacePlan" NOT NULL DEFAULT 'FREE',
ADD COLUMN     "planExpiresAt" TIMESTAMP(3),
ADD COLUMN     "planSource" "PlanSource";

