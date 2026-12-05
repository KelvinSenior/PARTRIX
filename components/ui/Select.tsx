import type { SelectHTMLAttributes } from "react";
import { appInput } from "@/lib/appStyles";

export default function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={[appInput, "aria-[invalid=true]:border-rose-400", className].filter(Boolean).join(" ")} />;
}
