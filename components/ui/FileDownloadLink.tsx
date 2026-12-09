"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { Share2 } from "lucide-react";
import { appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";
import { isInstalledApp, isNativeApp } from "@/lib/native";
import Modal from "@/components/ui/Modal";
import { toastError } from "@/components/ui/Toast";

type FileDownloadLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  /** Runs on every click, whichever way the file is delivered. */
  onClick?: () => void;
  /** Open in a new tab on the web (invoices). */
  newTab?: boolean;
};

/**
 * The same address with a one-off parameter. Files like invoices change when a booking is
 * edited, but their address doesn't, so phones (iPhone's PDF viewer especially) could show
 * a copy they already had. A fresh address on every tap always fetches the current file.
 */
function freshUrl(href: string) {
  const url = new URL(href, window.location.href);
  url.searchParams.set("_", String(Date.now()));
  return url.pathname + url.search;
}

/** Name from Content-Disposition, e.g. attachment; filename="INV-001.pdf". */
function fileNameFrom(response: Response, fallback: string) {
  const header = response.headers.get("content-disposition") ?? "";
  const star = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (star) return decodeURIComponent(star[1]);
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain?.[1] ?? fallback;
}

/**
 * Home-screen web apps (iPhone in particular) open downloads in a preview with no way to
 * share or save them. There, fetch the file and hand it to the phone's share sheet instead.
 * The Android app is excluded: it saves downloads natively.
 */
function shouldUseShareSheet() {
  if (!isInstalledApp() || isNativeApp()) return false;
  try {
    const probe = new File(["x"], "probe.pdf", { type: "application/pdf" });
    return typeof navigator.share === "function" && navigator.canShare?.({ files: [probe] }) === true;
  } catch {
    return false;
  }
}

/** A download link that also works from a phone's home-screen app. */
export default function FileDownloadLink({ href, className, children, onClick, newTab = false }: FileDownloadLinkProps) {
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  async function share(target: File) {
    try {
      await navigator.share({ files: [target], title: target.name });
      setFile(null);
    } catch (error) {
      const name = (error as DOMException)?.name;
      if (name === "AbortError") {
        setFile(null); // the person closed the share sheet
        return;
      }
      // iOS needs a fresh tap after an async download: show a button that shares on tap.
      setFile(target);
    }
  }

  async function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.();
    const url = freshUrl(href);
    if (!shouldUseShareSheet()) {
      event.currentTarget.href = url; // normal download, from a fresh address
      return;
    }
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(url, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("The file couldn't be downloaded. Please try again.");
      const blob = await response.blob();
      const fallbackName = new URL(href, window.location.href).pathname.split("/").pop() || "partrix-file";
      const shared = new File([blob], fileNameFrom(response, fallbackName), { type: blob.type || "application/octet-stream" });
      await share(shared);
    } catch (error) {
      toastError((error as Error).message || "The file couldn't be downloaded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a
        href={href}
        className={className}
        onClick={handleClick}
        aria-busy={busy || undefined}
        {...(newTab ? { target: "_blank", rel: "noopener noreferrer", download: true } : {})}
      >
        {children}
      </a>
      <Modal open={file !== null} onClose={() => setFile(null)} title="Your file is ready" description={file?.name} size="sm">
        <p className="text-sm text-slate-600 dark:text-slate-300">Share it, or choose &quot;Save to Files&quot; to keep a copy on your phone.</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setFile(null)} className={appBtnSecondary}>Close</button>
          <button type="button" onClick={() => file && void share(file)} className={appBtnPrimary}>
            <Share2 className="h-4 w-4" aria-hidden />
            Share or save
          </button>
        </div>
      </Modal>
    </>
  );
}
