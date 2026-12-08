import { headers } from "next/headers";
import { isNativeAppUserAgent } from "@/lib/nativeApp";

/** True when the current request comes from the Partrix Android app. */
export async function isNativeAppRequest() {
  try {
    return isNativeAppUserAgent((await headers()).get("user-agent"));
  } catch {
    return false;
  }
}
