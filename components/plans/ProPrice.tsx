import { PRO_PRICE, PRO_SAVING_PERCENT, formatProPrice } from "@/lib/plans";

type ProPriceProps = {
  /** "lg" for the landing page card, "sm" for Settings and promos. */
  size?: "lg" | "sm";
  /** Text colours for dark backgrounds. */
  dark?: boolean;
};

/** Launch price with the regular price struck through. */
export default function ProPrice({ size = "lg", dark = false }: ProPriceProps) {
  const big = size === "lg" ? "text-4xl" : "text-2xl";
  const muted = dark ? "text-slate-400" : "text-slate-500";

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`${big} font-semibold tracking-tight`}>{formatProPrice(PRO_PRICE.launch)}</span>
        <span className={`text-sm ${muted}`}>/ {PRO_PRICE.period}</span>
        <s className={`text-base ${muted} decoration-1`}>
          <span className="sr-only">Regular price </span>
          {formatProPrice(PRO_PRICE.regular)}
        </s>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            dark ? "bg-emerald-400/15 text-emerald-200 ring-1 ring-inset ring-emerald-300/30" : "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
          }`}
        >
          Save {PRO_SAVING_PERCENT}%
        </span>
      </p>
      <p className={`mt-1 text-xs ${muted}`}>
        Launch price. Regular price {formatProPrice(PRO_PRICE.regular)} / {PRO_PRICE.period}, prices in {PRO_PRICE.currency}.
      </p>
    </div>
  );
}
