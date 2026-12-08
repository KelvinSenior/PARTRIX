/** Public facts about the service, used by the legal pages and footer. */
export const siteConfig = {
  name: "Partrix",
  operator: "SKS Labs",
  url: "https://partrix.app",
  /** Set NEXT_PUBLIC_SUPPORT_EMAIL once a support inbox exists; pages hide the address until then. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null,
  legalUpdated: "7 December 2026",
};
