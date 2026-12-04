/**
 * One-off migration: moves base64 `data:` images out of database rows into the
 * StoredImage table, compressed, and rewrites references to /api/images/{id}.
 *
 *   npm run images:migrate            # migrate
 *   npm run images:migrate -- --dry-run
 *
 * Safe to re-run: rows that no longer contain data URLs are skipped.
 * Logos are also migrated automatically the first time settings are read.
 */
import "dotenv/config";
import sharp from "sharp";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../app/generated/prisma/index.js";

const dryRun = process.argv.includes("--dry-run");
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i;

function decode(value: unknown) {
  if (typeof value !== "string") return null;
  const match = DATA_URL.exec(value.trim());
  return match ? Buffer.from(match[2], "base64") : null;
}

async function compress(input: Buffer, kind: "INVENTORY" | "LOGO") {
  const pipeline = sharp(input, { limitInputPixels: 40_000_000, animated: false })
    .rotate()
    .resize({ width: kind === "LOGO" ? 512 : 1000, height: kind === "LOGO" ? 512 : 1000, fit: "inside", withoutEnlargement: true });
  const { data, info } = kind === "LOGO"
    ? await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer({ resolveWithObject: true })
    : await pipeline.webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
  return { bytes: data, width: info.width, height: info.height, mimeType: kind === "LOGO" ? "image/png" : "image/webp" };
}

async function store(organizationId: string, kind: "INVENTORY" | "LOGO", input: Buffer) {
  const image = await compress(input, kind);
  if (dryRun) return { id: "dry-run", saved: input.length - image.bytes.length };
  const row = await prisma.storedImage.create({
    data: {
      organizationId,
      kind,
      mimeType: image.mimeType,
      bytes: new Uint8Array(image.bytes),
      width: image.width,
      height: image.height,
      byteSize: image.bytes.length,
    },
    select: { id: true },
  });
  return { id: row.id, saved: input.length - image.bytes.length };
}

async function migrateInventory() {
  let migrated = 0;
  let failed = 0;
  let savedBytes = 0;
  let cursor: string | undefined;

  for (;;) {
    const items = await prisma.inventoryItem.findMany({
      where: { imageUrl: { startsWith: "data:image/" } },
      select: { id: true, organizationId: true, imageUrl: true },
      orderBy: { id: "asc" },
      take: 20,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (items.length === 0) break;
    cursor = items[items.length - 1].id;

    for (const item of items) {
      const bytes = decode(item.imageUrl);
      if (!bytes) continue;
      try {
        const stored = await store(item.organizationId, "INVENTORY", bytes);
        if (!dryRun) {
          await prisma.inventoryItem.update({ where: { id: item.id }, data: { imageUrl: `/api/images/${stored.id}` } });
        }
        migrated += 1;
        savedBytes += stored.saved;
      } catch (error) {
        failed += 1;
        console.error(`Inventory item ${item.id}: ${(error as Error).message}`);
      }
    }
  }

  return { migrated, failed, savedBytes };
}

async function migrateLogos() {
  let migrated = 0;
  let failed = 0;
  const organizations = await prisma.organization.findMany({ select: { id: true, settings: true } });

  for (const organization of organizations) {
    const settings = (organization.settings ?? {}) as Record<string, unknown>;
    const business = (settings.business ?? {}) as Record<string, unknown>;
    if (business.logoImageId) continue;
    const bytes = decode(business.logoData) ?? decode(business.logoUrl);
    if (!bytes) continue;
    try {
      const stored = await store(organization.id, "LOGO", bytes);
      if (!dryRun) {
        await prisma.organization.update({
          where: { id: organization.id },
          data: { settings: { ...settings, business: { ...business, logoImageId: stored.id, logoData: "", logoUrl: "" } } as never },
        });
      }
      migrated += 1;
    } catch (error) {
      failed += 1;
      console.error(`Organization ${organization.id} logo: ${(error as Error).message}`);
    }
  }

  return { migrated, failed };
}

try {
  const inventory = await migrateInventory();
  const logos = await migrateLogos();
  console.log(`${dryRun ? "[dry run] " : ""}Inventory images: ${inventory.migrated} migrated, ${inventory.failed} failed, ~${(inventory.savedBytes / 1024 / 1024).toFixed(1)} MB smaller.`);
  console.log(`${dryRun ? "[dry run] " : ""}Logos: ${logos.migrated} migrated, ${logos.failed} failed.`);
} finally {
  await prisma.$disconnect();
}
