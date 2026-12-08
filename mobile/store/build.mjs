// Builds the Google Play listing images from the screenshots in store/source.
//   node store/build.mjs        (run in mobile/; needs Microsoft Edge, as on any Windows PC)
// Output (store/output):
//   phone-1..6.png      1080×1920 phone screenshots with captions
//   feature-graphic.png 1024×500 feature graphic
//   icon-512.png        512×512 store icon
//
// Source screenshots come from the demo workspace (prisma/scripts/seed-demo.mts): made-up
// businesses and customers, never real customer data.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const src = (name) => pathToFileURL(join(here, "source", name)).href;
const out = (name) => join(here, "output", name);

const shots = [
  { file: "dashboard.png", title: "Your rental business at a glance", text: "Bookings, balances, stock and deliveries in one place." },
  { file: "bookings.png", title: "Every booking, from quote to return", text: "Search, filter and follow each rental's status." },
  { file: "booking.png", title: "Know what every customer owes", text: "Dates, deposits and balances on every booking." },
  { file: "calendar.png", title: "See what goes out and comes back", text: "Starts, returns and deliveries, day by day." },
  { file: "chart.png", title: "Revenue and expenses, month by month", text: "Spot your busy seasons and keep costs in check." },
  { file: "finance.png", title: "Payments, profit and what's owed", text: "PDF reports and CSV exports whenever you need them." },
];

const font = `"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;
const backdrop = `
  background: radial-gradient(900px 600px at 85% 0%, rgba(34,211,238,.28), transparent 60%),
              radial-gradient(700px 500px at 0% 100%, rgba(8,145,178,.30), transparent 60%), #050816;`;

function phoneHtml({ file, title, text }) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1080px; height: 1920px; overflow: hidden; font-family: ${font}; ${backdrop} color: #fff; }
  .copy { position: absolute; top: 110px; left: 90px; right: 90px; text-align: center; }
  h1 { font-size: 74px; line-height: 1.08; font-weight: 700; letter-spacing: -1.5px; text-wrap: balance; }
  p { margin-top: 26px; font-size: 36px; line-height: 1.35; color: #a5b4c8; }
  .phone { position: absolute; left: 50%; top: 470px; width: 660px; transform: translateX(-50%);
    padding: 18px; border-radius: 78px; background: #0f172a;
    box-shadow: 0 0 0 3px #1e293b, 0 60px 120px -20px rgba(34,211,238,.35), 0 40px 80px rgba(0,0,0,.55); }
  .screen { border-radius: 62px; overflow: hidden; background: #f8fafc; }
  .status { height: 54px; display: flex; align-items: center; justify-content: space-between; padding: 0 44px;
    font-size: 22px; font-weight: 600; color: #0f172a; background: #fff; }
  .dots { display: flex; gap: 8px; align-items: center; }
  .dots i { display: block; width: 26px; height: 14px; border-radius: 4px; background: #0f172a; }
  .dots b { display: block; width: 16px; height: 16px; border-radius: 50%; background: #0f172a; }
  img { display: block; width: 100%; }
</style></head><body>
  <div class="copy"><h1>${title}</h1><p>${text}</p></div>
  <div class="phone"><div class="screen">
    <div class="status"><span>9:41</span><span class="dots"><b></b><i></i></span></div>
    <img src="${src(file)}" alt="">
  </div></div>
</body></html>`;
}

const featureHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1024px; height: 500px; overflow: hidden; font-family: ${font}; ${backdrop} color: #fff; position: relative; }
  .copy { position: absolute; left: 72px; top: 92px; width: 520px; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 700; letter-spacing: .5px; }
  .brand img { width: 52px; height: 52px; }
  h1 { text-wrap: balance; margin-top: 34px; font-size: 50px; line-height: 1.08; font-weight: 700; letter-spacing: -1px; }
  p { margin-top: 20px; font-size: 22px; color: #a5b4c8; }
  .phone { position: absolute; right: 80px; top: 48px; width: 300px; padding: 9px; border-radius: 40px; background: #0f172a;
    box-shadow: 0 0 0 2px #1e293b, 0 30px 70px -10px rgba(34,211,238,.4), 0 20px 50px rgba(0,0,0,.5); }
  .phone .screen { border-radius: 32px; overflow: hidden; }
  .phone img { display: block; width: 100%; }
</style></head><body>
  <div class="copy">
    <div class="brand"><img src="${src("logo.png")}" alt="">Partrix</div>
    <h1>Run your rental business from your phone</h1>
    <p>Bookings · Stock · Payments · Invoices</p>
  </div>
  <div class="phone"><div class="screen"><img src="${src("dashboard.png")}" alt=""></div></div>
</body></html>`;

async function render(html, file, width, height) {
  const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
  if (!edge) throw new Error("Microsoft Edge not found");
  const dir = mkdtempSync(join(tmpdir(), "partrix-store-"));
  const page = join(dir, "page.html");
  writeFileSync(page, html);
  const port = 9500 + Math.floor(Math.random() * 400);
  const proc = spawn(edge, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${join(dir, "profile")}`, "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let targets;
  for (let i = 0; i < 60 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); }
  }
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.enable");
  await send("Page.navigate", { url: pathToFileURL(page).href });
  await sleep(1500);
  const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width, height, scale: 1 } });
  ws.close();
  proc.kill();
  // Play wants 24-bit PNG or JPEG without transparency for screenshots and the feature graphic.
  await sharp(Buffer.from(shot.result.data, "base64")).flatten({ background: "#050816" }).removeAlpha().png().toFile(file);
  console.log("wrote", file);
}

for (const [index, shot] of shots.entries()) await render(phoneHtml(shot), out(`phone-${index + 1}.png`), 1080, 1920);
await render(featureHtml, out("feature-graphic.png"), 1024, 500);
await sharp(join(here, "..", "assets", "icon-only.png")).resize(512, 512).png().toFile(out("icon-512.png"));
console.log("wrote", out("icon-512.png"));
