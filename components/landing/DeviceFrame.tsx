import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Check, Lock } from "lucide-react";

/** Screenshot sizes as captured (2× density): desktop 1440×900, phone 390×844. */
const DESKTOP = { width: 2880, height: 1800 };
const PHONE = { width: 1170, height: 2532 };

/** True when public/screenshots/<name> exists. Checked when the static page is built. */
export function hasScreenshot(name: string) {
  try {
    return existsSync(path.join(process.cwd(), "public", "screenshots", name));
  } catch {
    return false;
  }
}

/** Product-style placeholder used when a screenshot is missing. */
function Placeholder({ icon: Icon, label, rows }: { icon: LucideIcon; label: string; rows: string[] }) {
  return (
    <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-slate-50 to-cyan-50 p-6">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-100 text-cyan-800">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
        </div>
        <ul className="mt-4 space-y-2">
          {rows.map((row) => (
            <li key={row} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
              <Check className="h-4 w-4 shrink-0 text-cyan-700" aria-hidden />
              {row}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A desktop browser window around a screenshot. */
export function BrowserFrame({
  name,
  alt,
  address = "app.partrix.app",
  preload = false,
  sizes = "(max-width: 1024px) 100vw, 60vw",
  fallback,
  className = "",
}: {
  name: string;
  alt: string;
  address?: string;
  preload?: boolean;
  sizes?: string;
  fallback: { icon: LucideIcon; rows: string[] };
  className?: string;
}) {
  return (
    <figure
      className={`overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35),0_0_0_1px_rgba(15,23,42,0.02)] ${className}`}
    >
      <div className="flex items-center gap-3 border-b border-slate-200/80 bg-slate-50/90 px-3 py-2 sm:px-4 sm:py-2.5" aria-hidden>
        <span className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="mx-auto hidden min-w-0 max-w-xs flex-1 items-center justify-center gap-1.5 truncate rounded-md border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-500 sm:flex">
          <Lock className="h-3 w-3 shrink-0" />
          {address}
        </span>
        <span className="hidden w-12 sm:block" />
      </div>
      {hasScreenshot(name) ? (
        <Image
          src={`/screenshots/${name}`}
          alt={alt}
          width={DESKTOP.width}
          height={DESKTOP.height}
          sizes={sizes}
          preload={preload}
          className="block h-auto w-full"
        />
      ) : (
        <Placeholder icon={fallback.icon} label={alt} rows={fallback.rows} />
      )}
    </figure>
  );
}

/** A phone around a screenshot. Width is set by the caller. */
export function PhoneFrame({
  name,
  alt,
  sizes = "280px",
  preload = false,
  className = "",
}: {
  name: string;
  alt: string;
  sizes?: string;
  preload?: boolean;
  className?: string;
}) {
  if (!hasScreenshot(name)) return null;
  return (
    <figure
      className={`relative rounded-[2.4rem] bg-[#0B1020] p-[7px] shadow-[0_30px_70px_-15px_rgba(15,23,42,0.55)] ring-1 ring-white/10 ${className}`}
    >
      <div className="overflow-hidden rounded-[2rem] bg-white">
        {/* Status bar above the screen, so the camera never covers app content. */}
        <div aria-hidden className="relative flex aspect-[100/9] items-center justify-between px-[9%] text-[clamp(7px,1.1vw,11px)] font-semibold text-slate-900">
          <span>9:41</span>
          <span className="absolute left-1/2 top-1/2 h-[42%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0B1020]" />
          <span className="flex items-center gap-[3px]">
            <span className="h-[5px] w-[3px] rounded-[1px] bg-slate-900" />
            <span className="h-[7px] w-[3px] rounded-[1px] bg-slate-900" />
            <span className="h-[9px] w-[3px] rounded-[1px] bg-slate-900" />
            <span className="ml-1 h-[8px] w-[15px] rounded-[2px] border border-slate-900 p-[1px]"><span className="block h-full w-3/4 rounded-[1px] bg-slate-900" /></span>
          </span>
        </div>
        <Image
          src={`/screenshots/${name}`}
          alt={alt}
          width={PHONE.width}
          height={PHONE.height}
          sizes={sizes}
          preload={preload}
          className="block h-auto w-full"
        />
      </div>
    </figure>
  );
}

/** A cropped view of a desktop screenshot for feature tiles: hides the sidebar and zooms into the content. */
export function ScreenshotCrop({
  name,
  alt,
  position = "right top",
  zoom = 1.3,
  className = "",
}: {
  name: string;
  alt: string;
  position?: string;
  zoom?: number;
  className?: string;
}) {
  if (!hasScreenshot(name)) return null;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image
        src={`/screenshots/${name}`}
        alt={alt}
        fill
        sizes="(max-width: 768px) 100vw, 40vw"
        className="object-cover"
        style={{ objectPosition: position, transform: `scale(${zoom})`, transformOrigin: position }}
      />
    </div>
  );
}
