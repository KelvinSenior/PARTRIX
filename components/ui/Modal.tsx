"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl" };

/** Accessible dialog: Escape and backdrop close it, focus moves in and returns afterwards. */
export default function Modal({ open, title, description, onClose, children, footer, size = "lg" }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusable = panelRef.current?.querySelector<HTMLElement>("[data-autofocus], button:not([disabled]), input, select, textarea");
    (focusable ?? panelRef.current)?.focus();

    function handleKeydown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const { overflow } = document.body.style;
    document.addEventListener("keydown", handleKeydown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeydown);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4" role="presentation">
      <button type="button" tabIndex={-1} aria-label="Close dialog" onClick={onClose} className="animate-fade absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] [animation-duration:150ms]" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`animate-rise relative max-h-[90dvh] w-full ${widths[size]} overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-6 shadow-2xl outline-none [animation-duration:180ms] sm:rounded-2xl dark:border-white/10 dark:bg-slate-900`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {title ? <h2 id={titleId} className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2> : null}
            {description ? <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className={title || description ? "mt-5" : ""}>{children}</div>
        {footer ? <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
