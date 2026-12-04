import { cache } from "react";
import { ForbiddenError } from "@/lib/domainErrors";
import { getAuthCookie } from "@/lib/cookies";
import { getCurrentUserFromToken } from "@/services/auth";

/**
 * The signed-in user for the current request. Memoised with React cache(), so
 * a page and every service it calls share one cookie read and one DB lookup.
 */
export const getCurrentTenantUser = cache(async () => {
  const token = await getAuthCookie();
  if (!token) return null;

  return getCurrentUserFromToken(token);
});

export async function getCurrentOrganizationId() {
  const user = await getCurrentTenantUser();
  return user?.organizationId ?? null;
}

export async function requireOrganizationContext() {
  const user = await getCurrentTenantUser();

  if (!user || !user.organizationId) {
    throw new ForbiddenError("You must belong to an organization to access this workspace.");
  }

  return user;
}
