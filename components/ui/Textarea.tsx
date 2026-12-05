import type { TextareaHTMLAttributes } from "react";
import { appTextarea } from "@/lib/appStyles";

export default function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={[appTextarea, "aria-[invalid=true]:border-rose-400", className].filter(Boolean).join(" ")} />;
}
