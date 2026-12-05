/**
 * Shared Tailwind class groups. One source of truth for surfaces, type,
 * buttons and form controls so every screen looks like the same product.
 */

export const appShell = "app-shell min-h-[100dvh] text-slate-900 dark:text-slate-100";

/* Surfaces */
export const appCard =
  "rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)] sm:p-6 dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100 dark:shadow-none";

export const appCardElevated =
  "rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-[0_8px_24px_rgba(15,23,42,0.08)] sm:p-6 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 dark:shadow-none";

export const appCardInner =
  "rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200";

/* Typography */
export const appEyebrow = "text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";

export const appTitle = "text-2xl font-semibold tracking-tight text-slate-900 dark:text-white";

export const appSectionTitle = "text-base font-semibold text-slate-900 dark:text-white";

export const appSubtitle = "text-sm leading-relaxed text-slate-500 dark:text-slate-400";

export const appMuted = "text-sm text-slate-500 dark:text-slate-400";

/* Buttons (44px tall on touch screens, 40px on desktop) */
const appBtnBase =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 dark:focus-visible:ring-offset-slate-950";

export const appBtnPrimary =
  `${appBtnBase} bg-cyan-600 text-white shadow-sm hover:bg-cyan-700 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400`;

export const appBtnSecondary =
  `${appBtnBase} border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10`;

export const appBtnGhost =
  `${appBtnBase} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white`;

export const appBtnDanger =
  `${appBtnBase} border border-rose-200 bg-white text-rose-700 shadow-sm hover:bg-rose-50 dark:border-rose-400/30 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-500/10`;

export const appBtnDangerSolid =
  `${appBtnBase} bg-rose-600 text-white shadow-sm hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400`;

/* Form controls */
export const appLabel = "block text-sm font-medium text-slate-700 dark:text-slate-300";

export const appInput =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:border-white/15 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/20 dark:disabled:bg-white/5";

export const appTextarea =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-cyan-600 focus:ring-2 focus:ring-cyan-500/20 dark:border-white/15 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/20";

export const appHint = "mt-1.5 text-xs text-slate-500 dark:text-slate-400";

/* Feedback */
export const appAlertError =
  "rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200";

export const appAlertSuccess =
  "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200";

export const appAlertWarning =
  "rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100";

export const appAlertInfo =
  "rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900 dark:border-cyan-400/30 dark:bg-cyan-500/10 dark:text-cyan-100";

/* Tables */
export const appTableWrap = "-mx-1 overflow-x-auto";
export const appTable = "w-full min-w-[640px] text-left text-sm";
export const appTh = "px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";
export const appTr = "border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]";
export const appTd = "px-3 py-3 align-middle text-slate-700 dark:text-slate-300";
