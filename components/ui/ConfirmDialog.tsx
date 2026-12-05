"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import Modal from "@/components/ui/Modal";
import { appBtnDangerSolid, appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive actions get a red confirm button. */
  tone?: "danger" | "default";
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Promise-based replacement for window.confirm with a styled, accessible dialog. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((next) => {
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={options !== null}
        onClose={() => settle(false)}
        title={options?.title}
        description={options?.description}
        size="sm"
        footer={
          <>
            <button type="button" className={appBtnSecondary} onClick={() => settle(false)}>
              {options?.cancelLabel ?? "Cancel"}
            </button>
            <button
              type="button"
              data-autofocus
              className={options?.tone === "danger" ? appBtnDangerSolid : appBtnPrimary}
              onClick={() => settle(true)}
            >
              {options?.confirmLabel ?? "Confirm"}
            </button>
          </>
        }
      >
        {null}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  // Outside the provider (e.g. tests) fall back to the browser dialog.
  return confirm ?? (async (options) => window.confirm(options.description ? `${options.title}\n\n${options.description}` : options.title));
}
