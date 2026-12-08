// Builds the source images for `npm run assets` (@capacitor/assets) from the Partrix logo.
// Output: assets/icon-only.png, icon-foreground.png, icon-background.png, splash.png, splash-dark.png
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const logo = join(root, "..", "public", "brand", "Partrix_Logo_icon-only-no_background.png");
const out = join(root, "assets");
const brand = "#050816";
mkdirSync(out, { recursive: true });

async function compose(size, logoSize, background, file) {
  // The source has built-in padding: trim it so sizes below are the visible mark.
  const mark = await sharp(await sharp(logo).trim().toBuffer()).resize(logoSize, logoSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toFile(join(out, file));
}

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
await compose(1024, 600, brand, "icon-only.png");
// Adaptive icons are masked to a circle or squircle: keep the mark inside the central safe zone.
await compose(1024, 500, transparent, "icon-foreground.png");
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: brand } }).png().toFile(join(out, "icon-background.png"));
await compose(2732, 440, brand, "splash.png");
await compose(2732, 440, brand, "splash-dark.png");
console.log("Assets written to", out);
