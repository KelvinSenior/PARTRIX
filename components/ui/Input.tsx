import type { InputHTMLAttributes } from "react";
import { appInput } from "@/lib/appStyles";

const invalid = "aria-[invalid=true]:border-rose-400 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-rose-500/15";

export default function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={[appInput, invalid, className].filter(Boolean).join(" ")} />;
}
