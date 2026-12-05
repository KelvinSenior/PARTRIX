"use client";

import { Toaster } from "react-hot-toast";
import ErrorBoundary from "./ErrorBoundary";
import { ConfirmProvider } from "./ConfirmDialog";

export default function UiProvider({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <ConfirmProvider>
        {children}
        <Toaster
          position="top-center"
          containerStyle={{ top: 16 }}
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: "0.875rem",
              background: "#0f172a",
              color: "#f8fafc",
              fontSize: "0.875rem",
              padding: "10px 14px",
              boxShadow: "0 12px 32px rgba(15, 23, 42, 0.25)",
            },
            success: { iconTheme: { primary: "#22d3ee", secondary: "#0f172a" } },
            error: { iconTheme: { primary: "#fb7185", secondary: "#0f172a" } },
          }}
        />
      </ConfirmProvider>
    </ErrorBoundary>
  );
}
