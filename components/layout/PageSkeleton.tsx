import { appShell } from "@/lib/appStyles";

type Variant = "dashboard" | "list" | "grid" | "detail" | "form" | "calendar";

const block = "animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]";

function Body({ variant }: { variant: Variant }) {
  switch (variant) {
    case "dashboard":
      return (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className={`${block} h-32`} />)}
          </div>
          <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
            <div className={`${block} h-72`} />
            <div className={`${block} h-72`} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className={`${block} h-64`} />
            <div className={`${block} h-64`} />
          </div>
        </>
      );
    case "grid":
      return (
        <>
          <div className={`${block} h-24`} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => <div key={index} className={`${block} h-64`} />)}
          </div>
        </>
      );
    case "detail":
      return (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_0.6fr]">
          <div className="space-y-5">
            <div className={`${block} h-48`} />
            <div className={`${block} h-80`} />
          </div>
          <div className="space-y-5">
            <div className={`${block} h-40`} />
            <div className={`${block} h-56`} />
          </div>
        </div>
      );
    case "form":
      return <div className={`${block} h-[28rem] max-w-2xl`} />;
    case "calendar":
      return (
        <div className="space-y-3">
          <div className={`${block} h-12`} />
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, index) => <div key={index} className={`${block} h-20 rounded-xl`} />)}
          </div>
        </div>
      );
    case "list":
    default:
      return (
        <>
          <div className={`${block} h-24`} />
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => <div key={index} className={`${block} h-20`} />)}
          </div>
        </>
      );
  }
}

/**
 * Loading UI shaped like AppShell (sidebar + header + content), so the page
 * does not jump when the real content streams in.
 */
export default function PageSkeleton({ variant = "list", label = "Loading" }: { variant?: Variant; label?: string }) {
  return (
    <div className={`${appShell} -mx-4 overflow-x-clip md:-mx-6 lg:-mx-8 lg:pl-64`} aria-busy="true" aria-label={label}>
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white lg:block dark:border-white/10 dark:bg-slate-950" />
      <div className="h-14 border-b border-slate-200/80 bg-white/85 sm:h-16 dark:border-white/10 dark:bg-slate-950/80" />
      <section className="mx-auto w-full max-w-7xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <div className={`${block} h-14 max-w-md`} />
        <Body variant={variant} />
        <span className="sr-only">{label}…</span>
      </section>
    </div>
  );
}
