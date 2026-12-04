-- CreateEnum
CREATE TYPE "StoredImageKind" AS ENUM ('INVENTORY', 'LOGO');

-- CreateTable
CREATE TABLE "StoredImage" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "kind" "StoredImageKind" NOT NULL,
    "mimeType" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoredImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StoredImage_organizationId_idx" ON "StoredImage"("organizationId");

-- AddForeignKey
ALTER TABLE "StoredImage" ADD CONSTRAINT "StoredImage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

