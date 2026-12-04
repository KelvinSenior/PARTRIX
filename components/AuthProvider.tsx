"use client";

import { createContext, useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchSessionUser } from "@/services/session";
import { AuthContextValue, SessionUser } from "@/types/auth";

export const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Client auth helpers. Pages receive the signed-in user from the server, so
 * this provider no longer fetches the session on every page load; call
 * `refreshSession()` if a client component really needs it.
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      setUser(await fetchSessionUser());
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => undefined);
    setUser(null);
    router.replace("/login");
    router.refresh();
  }, [router]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    refreshSession,
    logout,
  }), [loading, logout, refreshSession, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
