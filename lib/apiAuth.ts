import { getCurrentTenantUser } from "@/lib/tenant";

/** The signed-in user for an API route, or null. Shares the per-request cache. */
export async function getAuthenticatedUser() {
  return getCurrentTenantUser();
}
