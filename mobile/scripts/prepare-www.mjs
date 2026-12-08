// Writes www/offline.html from scripts/offline.template.html before `cap sync`, with the
// app URL and icon inlined: when the site is unreachable, Capacitor serves only that one
// file locally, so it can't load anything else.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appUrl = (process.env.PARTRIX_APP_URL || "https://partrix.app").replace(/\/+$/, "");
const icon = readFileSync(join(root, "..", "public", "icons", "icon-192.png")).toString("base64");

const html = readFileSync(join(root, "scripts", "offline.template.html"), "utf8")
  .replace("__ICON__", `data:image/png;base64,${icon}`)
  .replace("__APP_URL__", JSON.stringify(appUrl));

writeFileSync(join(root, "www", "offline.html"), html);
console.log(`App URL: ${appUrl}`);
