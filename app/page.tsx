import type { Metadata } from "next";
import LandingPage from "@/components/landing/LandingPage";

const title = "Partrix | Rental business software for bookings, stock and payments";
const description =
  "Run your rental business without the chaos. Bookings, inventory, customers, payments, deliveries and returns in one simple workspace. Free to start.";

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: "https://partrix.app",
  },
  openGraph: {
    title,
    description,
    url: "https://partrix.app",
    siteName: "Partrix",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function HomePage() {
  return <LandingPage />;
}
