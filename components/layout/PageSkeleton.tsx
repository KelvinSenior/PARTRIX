import { appShell } from "@/lib/appStyles";

type Variant = "dashboard" | "list" | "grid" | "detail" | "form" | "calendar";

const block = "animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/[0.06]";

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
    <main className={`${appShell} overflow-x-clip`} aria-busy="true" aria-label={label}>
      <div className="app-shell-grid mx-auto grid min-h-[100dvh] w-full max-w-[1800px] gap-5 px-0 py-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-6 lg:py-6">
        <div className={`${block} hidden rounded-[30px] lg:block lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)]`} />
        <section className="min-w-0 space-y-5">
          <div className={`${block} h-32 rounded-[28px]`} />
          <div className={`${block} h-16 max-w-md`} />
          <Body variant={variant} />
          <span className="sr-only">{label}…</span>
        </section>
      </div>
    </main>
  );
}
