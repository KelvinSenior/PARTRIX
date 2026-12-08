// Minimal types for @paystack/inline-js (the package ships none). Only what Partrix uses.
declare module "@paystack/inline-js" {
  type PopupCallbacks = {
    onSuccess?: (transaction: { id: number; reference: string; message: string }) => void;
    onCancel?: () => void;
    onLoad?: (transaction: { id: number; accessCode: string }) => void;
    onError?: (error: { message: string }) => void;
  };

  export default class PaystackPop {
    resumeTransaction(accessCode: string, callbacks?: PopupCallbacks): unknown;
  }
}
