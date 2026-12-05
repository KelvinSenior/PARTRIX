import { appBtnDangerSolid, appBtnGhost, appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

const variantClass: Record<ButtonVariant, string> = {
  primary: appBtnPrimary,
  secondary: appBtnSecondary,
  ghost: appBtnGhost,
  danger: appBtnDangerSolid,
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "!min-h-9 px-3 text-xs",
  md: "",
  lg: "sm:!min-h-11 px-5",
  xl: "!min-h-12 px-6 text-base",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = "") {
  return [variantClass[variant], sizeClass[size], extra].filter(Boolean).join(" ");
}
