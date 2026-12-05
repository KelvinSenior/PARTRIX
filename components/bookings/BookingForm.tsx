"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toastSuccess } from "@/components/ui/Toast";
import type { BookingItemPayload } from "@/types/booking";
import type { InventoryItemDTO } from "@/types/inventory";
import type { SettingsDTO } from "@/types/settings";
import type { PaymentMethod } from "@/types/finance";
import PremiumButton from "@/components/ui/PremiumButton";
import { formatAmount } from "@/lib/branding";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  CreditCard,
  Package,
  Save,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import NumberInput, { selectAllOnFocus } from "@/components/ui/NumberInput";

const steps = [
  { key: "customer", title: "Customer", description: "Select or add a customer" },
  { key: "details", title: "Rental details", description: "Pick the rental dates and duration" },
  { key: "inventory", title: "Inventory", description: "Choose what to rent" },
  { key: "pricing", title: "Pricing", description: "Review the estimate" },
  { key: "payment", title: "Payment", description: "Confirm deposit and status" },
  { key: "review", title: "Review", description: "Confirm everything" },
] as const;

const paymentMethodOptions: Array<{ label: string; value: PaymentMethod }> = [
  { label: "Cash", value: "CASH" },
  { label: "Credit card", value: "CREDIT_CARD" },
  { label: "Bank transfer", value: "BANK_TRANSFER" },
  { label: "Check", value: "CHECK" },
  { label: "Mobile wallet", value: "MOBILE_WALLET" },
];

function getRentalDays(eventDate: string, returnDate: string) {
  if (!eventDate) return 1;

  const start = Date.parse(`${eventDate}T00:00:00Z`);
  const end = Date.parse(`${returnDate || eventDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 1;

  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

type CustomerOption = {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
};

export default function BookingForm({ settings }: { settings: SettingsDTO }) {
  const router = useRouter();
  const [inventory, setInventory] = useState<InventoryItemDTO[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [pickedCustomer, setPickedCustomer] = useState<CustomerOption | null>(null);
  const [items, setItems] = useState<BookingItemPayload[]>([]);
  const activeSettings = settings;
  const [activeStep, setActiveStep] = useState(0);

  const [customerMode, setCustomerMode] = useState<"new" | "existing">("new");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [inventorySearch, setInventorySearch] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [address, setAddress] = useState("");

  const [eventDate, setEventDate] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("0.00");
  const [setupFee, setSetupFee] = useState("0.00");
  const [discount, setDiscount] = useState("0.00");
  const [status, setStatus] = useState("PENDING");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentType, setPaymentType] = useState<"RENTAL" | "SECURITY_DEPOSIT">("RENTAL");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(settings.payment.acceptedMethods[0] ?? "CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const firstNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const customerSearchRef = useRef<HTMLInputElement>(null);
  const eventDateRef = useRef<HTMLInputElement>(null);
  const deliveryDateRef = useRef<HTMLInputElement>(null);
  const returnDateRef = useRef<HTMLInputElement>(null);
  const paymentAmountRef = useRef<HTMLInputElement>(null);
  const depositAmountRef = useRef<HTMLInputElement>(null);
  const paymentMethodRef = useRef<HTMLSelectElement>(null);
  const paymentReferenceRef = useRef<HTMLInputElement>(null);
  const inventoryPanelRef = useRef<HTMLDivElement>(null);

  // Search customers on the server as the user types, instead of preloading a capped list.
  useEffect(() => {
    if (customerMode !== "existing") return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ limit: "8", sortBy: "createdAt", order: "desc" });
      const query = customerSearch.trim();
      if (query) params.set("q", query);
      setCustomersLoading(true);
      fetch(`/api/customers?${params.toString()}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : { customers: [] }))
        .then((data) => setCustomers(data.customers ?? []))
        .catch(() => {
          if (!controller.signal.aborted) setCustomers([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setCustomersLoading(false);
        });
    }, customerSearch ? 250 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [customerMode, customerSearch]);

  // A restored draft may reference a customer that is not in the current search results.
  useEffect(() => {
    if (!selectedCustomerId || pickedCustomer?.id === selectedCustomerId) return;
    const controller = new AbortController();
    fetch(`/api/customers/${selectedCustomerId}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.customer) setPickedCustomer(data.customer);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [selectedCustomerId, pickedCustomer?.id]);

  // Inventory is only needed once the user moves past the first step, so the
  // bookings page does not fetch the whole catalogue just to show the list.
  const needsInventory = activeStep >= 1 || items.length > 0;

  useEffect(() => {
    if (!needsInventory) return;
    const controller = new AbortController();
    const params = new URLSearchParams({
      status: "AVAILABLE",
      availability: "all",
      sort: "name",
    });
    if (eventDate) params.set("eventDate", eventDate);
    if (deliveryDate) params.set("deliveryDate", deliveryDate);
    if (returnDate) params.set("returnDate", returnDate);

    setInventoryLoading(true);
    fetch(`/api/inventory?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Inventory availability could not be loaded.");
        }
        return response.json();
      })
      .then((data) => setInventory(data.items ?? []))
      .catch((caught) => {
        if (!controller.signal.aborted) {
          setInventory([]);
          setError((caught as Error).message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setInventoryLoading(false);
      });

    return () => controller.abort();
  }, [eventDate, deliveryDate, returnDate, needsInventory]);

  useEffect(() => {
    if (!eventDate || returnDate) {
      return;
    }

    const defaultReturnDate = new Date(`${eventDate}T00:00:00Z`);
    defaultReturnDate.setUTCDate(defaultReturnDate.getUTCDate() + Math.max(activeSettings.rental.defaultRentalTermDays - 1, 0));
    setReturnDate(defaultReturnDate.toISOString().slice(0, 10));
  }, [eventDate, returnDate, activeSettings.rental.defaultRentalTermDays]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("partrix-booking-draft");
      if (!stored) return;
      const draft = JSON.parse(stored);
      if (draft?.firstName) setFirstName(draft.firstName ?? "");
      if (draft?.lastName) setLastName(draft.lastName ?? "");
      if (draft?.email) setEmail(draft.email ?? "");
      if (draft?.phone) setPhone(draft.phone ?? "");
      if (draft?.company) setCompany(draft.company ?? "");
      if (draft?.address) setAddress(draft.address ?? "");
      if (draft?.eventDate) setEventDate(draft.eventDate ?? "");
      if (draft?.deliveryDate) setDeliveryDate(draft.deliveryDate ?? "");
      if (draft?.returnDate) setReturnDate(draft.returnDate ?? "");
      if (draft?.depositAmount !== undefined) setDepositAmount(draft.depositAmount ?? "");
      if (draft?.deliveryFee) setDeliveryFee(draft.deliveryFee ?? "0.00");
      if (draft?.setupFee) setSetupFee(draft.setupFee ?? "0.00");
      if (draft?.discount) setDiscount(draft.discount ?? "0.00");
      if (draft?.notes) setNotes(draft.notes ?? "");
      if (draft?.status) setStatus(draft.status ?? "PENDING");
      if (draft?.paymentAmount) setPaymentAmount(draft.paymentAmount ?? "");
      if (draft?.paymentType) setPaymentType(draft.paymentType ?? "RENTAL");
      if (draft?.paymentMethod) setPaymentMethod(draft.paymentMethod);
      if (draft?.paymentReference) setPaymentReference(draft.paymentReference ?? "");
      if (draft?.selectedCustomerId) setSelectedCustomerId(draft.selectedCustomerId ?? "");
      if (draft?.customerMode) setCustomerMode(draft.customerMode ?? "new");
      if (draft?.customerSearch) setCustomerSearch(draft.customerSearch ?? "");
      if (draft?.items) setItems(draft.items ?? []);
      setSuccess("Draft restored from your last session.");
    } catch {
      // ignore invalid draft data
    }
  }, []);

  const filteredCustomers = customers;

  const filteredInventory = useMemo(() => {
    const query = inventorySearch.trim().toLowerCase();
    if (!query) return inventory;
    return inventory.filter((item) => {
      const haystack = `${item.name ?? ""} ${item.sku ?? ""} ${item.category ?? ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [inventorySearch, inventory]);

  const bookingTotals = useMemo(() => {
    const rentalDays = getRentalDays(eventDate, returnDate);
    const subtotal = items.reduce((sum, item) => {
      const inventoryItem = inventory.find((inventoryRow) => inventoryRow.id === item.inventoryItemId);
      const unitPrice = inventoryItem?.rentalPrice ?? 0;
      const line = Math.max(unitPrice * item.quantity * rentalDays - item.discount, 0);
      return sum + line;
    }, 0);

    const fees = Number(deliveryFee) + Number(setupFee);
    const total = Math.max(subtotal + fees - Number(discount), 0);
    const defaultDeposit = Number(((total * activeSettings.deposit.requiredDepositPercent) / 100).toFixed(2));
    const enteredDeposit = depositAmount.trim() === "" ? defaultDeposit : Number(depositAmount);
    const deposit = Number.isFinite(enteredDeposit) ? enteredDeposit : 0;
    const balance = Number((total + deposit).toFixed(2));
    return { subtotal, total, deposit, defaultDeposit, balance, rentalDays };
  }, [items, inventory, eventDate, returnDate, deliveryFee, setupFee, discount, depositAmount, activeSettings.deposit.requiredDepositPercent]);

  const selectedItems = items.filter((item) => item.inventoryItemId);
  const selectedCustomer = pickedCustomer?.id === selectedCustomerId
    ? pickedCustomer
    : customers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const paymentAmountValue = Number(paymentAmount) || 0;
  const appliedInitialPayment = paymentType === "SECURITY_DEPOSIT"
    ? Math.min(paymentAmountValue, bookingTotals.deposit)
    : Math.min(paymentAmountValue, bookingTotals.balance);
  const balanceAfterPayment = Math.max(bookingTotals.balance - appliedInitialPayment, 0);

  function updateItem(index: number, updated: Partial<BookingItemPayload>) {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...updated } : item)),
    );
  }

  function addItemToPlan(inventoryItem: InventoryItemDTO) {
    const existing = items.find((item) => item.inventoryItemId === inventoryItem.id);
    if (inventoryItem.periodAvailableQuantity < 1) return;
    if (existing) {
      if (existing.quantity >= inventoryItem.periodAvailableQuantity) {
        setError(`Only ${inventoryItem.periodAvailableQuantity} unit(s) are available for this period.`);
        return;
      }
      setItems((current) => current.map((item) => item.inventoryItemId === inventoryItem.id ? { ...item, quantity: item.quantity + 1 } : item));
      return;
    }
    setItems((current) => [...current, { inventoryItemId: inventoryItem.id, quantity: 1, discount: 0, notes: "" }]);
  }

  function removeItem(index: number) {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function clearValidationError(field: string) {
    setValidationErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    if (error) setError(null);
  }

  function focusValidationField(field: string) {
    const focusTargets: Record<string, () => void> = {
      customer: () => customerSearchRef.current?.focus(),
      firstName: () => firstNameRef.current?.focus(),
      depositAmount: () => depositAmountRef.current?.focus(),
      email: () => emailRef.current?.focus(),
      phone: () => phoneRef.current?.focus(),
      eventDate: () => eventDateRef.current?.focus(),
      deliveryDate: () => deliveryDateRef.current?.focus(),
      returnDate: () => returnDateRef.current?.focus(),
      paymentAmount: () => paymentAmountRef.current?.focus(),
      paymentMethod: () => paymentMethodRef.current?.focus(),
      paymentReference: () => paymentReferenceRef.current?.focus(),
      items: () => inventoryPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
    };

    const target = focusTargets[field];
    if (target) {
      setTimeout(target, 0);
      return;
    }

    if (field.startsWith("customer.")) {
      setTimeout(() => customerSearchRef.current?.focus(), 0);
    }
  }

  function getStepForField(field: string) {
    if (["customer", "firstName", "lastName", "email", "phone"].includes(field)) return 0;
    if (["eventDate", "deliveryDate", "returnDate"].includes(field)) return 1;
    if (["items"].includes(field)) return 2;
    if (["depositAmount"].includes(field)) return 3;
    if (["paymentAmount", "paymentMethod", "paymentReference"].includes(field)) return 4;
    return 0;
  }

  function collectValidationErrors(stepIndex: number) {
    const nextErrors: Record<string, string> = {};

    switch (stepIndex) {
      case 0:
        if (customerMode === "existing") {
          if (!selectedCustomerId) {
            nextErrors.customer = "Please select a customer before continuing.";
          }
        } else {
          if (!firstName.trim()) {
            nextErrors.firstName = "Please enter the customer's first name.";
          }
          if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            nextErrors.email = "Enter a valid email address.";
          }
          if (phone.trim() && !/^[\d\s+\-().]*$/.test(phone)) {
            nextErrors.phone = "Phone number contains invalid characters.";
          }
        }
        break;
      case 1:
        if (!eventDate) {
          nextErrors.eventDate = "Please choose an event date before continuing.";
        }

        if (deliveryDate && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(deliveryDate)) {
          nextErrors.deliveryDate = "Delivery date must be a valid date.";
        }

        if (returnDate && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(returnDate)) {
          nextErrors.returnDate = "Return date must be a valid date.";
        }

        if (eventDate && deliveryDate && !Number.isNaN(Date.parse(deliveryDate)) && !Number.isNaN(Date.parse(eventDate)) && new Date(deliveryDate) > new Date(eventDate)) {
          nextErrors.deliveryDate = "Delivery date should be on or before the event date.";
        }

        if (eventDate && returnDate && !Number.isNaN(Date.parse(returnDate)) && !Number.isNaN(Date.parse(eventDate)) && new Date(returnDate) < new Date(eventDate)) {
          nextErrors.returnDate = "Return date should be on or after the event date.";
        }
        break;
      case 2:
        if (selectedItems.length === 0) {
          nextErrors.items = "Choose at least one inventory item before continuing.";
        } else {
          for (const selectedItem of selectedItems) {
            const inventoryItem = inventory.find((item) => item.id === selectedItem.inventoryItemId);
            if (!inventoryItem || selectedItem.quantity > inventoryItem.periodAvailableQuantity) {
              nextErrors.items = inventoryItem
                ? `Only ${inventoryItem.periodAvailableQuantity} unit(s) of ${inventoryItem.name} are available for these dates.`
                : "Refresh the inventory list before continuing.";
              break;
            }
          }
        }
        break;
      case 3: {
        if (depositAmount.trim() !== "") {
          const amount = Number(depositAmount);
          if (
            !Number.isFinite(amount) ||
            amount < 0 ||
            amount > 9_999_999_999.99 ||
            !/^\d+(?:\.\d{1,2})?$/.test(depositAmount.trim())
          ) {
            nextErrors.depositAmount = "Enter a refundable deposit of zero or more with no more than two decimal places.";
          }
        }
        break;
      }
      case 4: {
        const hasPaymentAmount = paymentAmount.trim() !== "";
        const amount = Number(paymentAmount);
        const hasPayment = hasPaymentAmount && Number.isFinite(amount) && amount > 0;

        if (hasPaymentAmount && (
          !Number.isFinite(amount) ||
          amount <= 0 ||
          amount > 9_999_999_999.99 ||
          !/^\d+(?:\.\d{1,2})?$/.test(paymentAmount.trim())
        )) {
          nextErrors.paymentAmount = "Enter a payment amount greater than zero with no more than two decimal places.";
        } else if (status === "CONFIRMED" && !hasPayment) {
          nextErrors.paymentAmount = "Record a payment during booking to confirm it.";
        }

        if (hasPayment && !activeSettings.payment.acceptedMethods.includes(paymentMethod)) {
          nextErrors.paymentMethod = "Select a payment method enabled in workspace settings.";
        }
        if (hasPayment && activeSettings.payment.requireTransactionReference && !paymentReference.trim()) {
          nextErrors.paymentReference = "Transaction reference is required by workspace settings.";
        }
        break;
      }
      default:
        break;
    }

    return nextErrors;
  }

  function validateStep(stepIndex: number) {
    const nextErrors = collectValidationErrors(stepIndex);
    setValidationErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0];
      setError(nextErrors[firstField]);
      focusValidationField(firstField);
      return false;
    }

    setError(null);
    return true;
  }

  function validateBookingBeforeSubmit() {
    const nextErrors: Record<string, string> = {};
    const stepsToValidate = [0, 1, 2, 3, 4] as const;

    stepsToValidate.forEach((stepIndex) => {
      Object.assign(nextErrors, collectValidationErrors(stepIndex));
    });

    setValidationErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstField = Object.keys(nextErrors)[0];
      const firstInvalidStep = stepsToValidate.find((stepIndex) => {
        const errorsForStep = collectValidationErrors(stepIndex);
        return Object.keys(errorsForStep).some((field) => Boolean(nextErrors[field]));
      });

      setActiveStep(firstInvalidStep ?? 0);
      setError(nextErrors[firstField]);
      focusValidationField(firstField);
      return false;
    }

    setError(null);
    return true;
  }

  function mapApiValidationErrors(details?: Record<string, unknown>) {
    const rawFields = details?.fields;
    if (!rawFields || typeof rawFields !== "object" || Array.isArray(rawFields)) {
      return {};
    }

    const nextErrors: Record<string, string> = {};

    Object.entries(rawFields).forEach(([fieldPath, messages]) => {
      const normalizedPath = fieldPath
        .replace(/^customer\./, "")
        .replace(/^booking\./, "")
        .replace(/^\./, "")
        .toLowerCase();

      const normalizedField = normalizedPath === "firstname"
        ? "firstName"
        : normalizedPath === "lastname"
          ? "lastName"
          : normalizedPath === "depositamount"
            ? "depositAmount"
          : normalizedPath === "initialpayment.amount"
            ? "paymentAmount"
            : normalizedPath === "initialpayment.method"
              ? "paymentMethod"
              : normalizedPath === "initialpayment.transactionreference"
                ? "paymentReference"
          : normalizedPath === "eventdate"
            ? "eventDate"
            : normalizedPath === "deliverydate"
              ? "deliveryDate"
              : normalizedPath === "returndate"
                ? "returnDate"
                : normalizedPath;

      if (!normalizedField) {
        return;
      }

      const fieldMessages = Array.isArray(messages) ? messages : [messages];
      const firstMessage = fieldMessages.find((message): message is string => typeof message === "string" && message.length > 0);

      if (firstMessage) {
        nextErrors[normalizedField] = firstMessage;
      }
    });

    return nextErrors;
  }

  function clearForm() {
    setActiveStep(0);
    setItems([]);
    setCustomerMode("new");
    setSelectedCustomerId("");
    setCustomerSearch("");
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setCompany("");
    setAddress("");
    setEventDate("");
    setDeliveryDate("");
    setReturnDate("");
    setDepositAmount("");
    setDeliveryFee("0.00");
    setSetupFee("0.00");
    setDiscount("0.00");
    setStatus("PENDING");
    setPaymentAmount("");
    setPaymentType("RENTAL");
    setPaymentMethod(activeSettings.payment.acceptedMethods[0] ?? "CASH");
    setPaymentReference("");
    setNotes("");
    setError(null);
    setValidationErrors({});
    setSuccess("Booking flow cleared.");
    window.localStorage.removeItem("partrix-booking-draft");
  }

  function saveDraft() {
    const draft = {
      customerMode,
      selectedCustomerId,
      customerSearch,
      firstName,
      lastName,
      email,
      phone,
      company,
      address,
      eventDate,
      deliveryDate,
      returnDate,
      depositAmount,
      deliveryFee,
      setupFee,
      discount,
      status,
      paymentAmount,
      paymentType,
      paymentMethod,
      paymentReference,
      notes,
      items,
    };
    window.localStorage.setItem("partrix-booking-draft", JSON.stringify(draft));
    setError(null);
    setSuccess("Draft saved locally.");
  }

  function handleNext() {
    if (!validateStep(activeStep)) return;
    setActiveStep((current) => Math.min(current + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handlePrevious() {
    setActiveStep((current) => Math.max(current - 1, 0));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!validateBookingBeforeSubmit()) {
      return;
    }

    setSubmitting(true);

    const customerPayload = customerMode === "existing"
      ? { id: selectedCustomerId }
      : { firstName, lastName, email: email || null, phone, company, address };

    const payload = {
      customer: customerPayload,
      eventDate,
      deliveryDate: deliveryDate || null,
      returnDate: returnDate || null,
      ...(depositAmount.trim() !== "" ? { depositAmount: Number(depositAmount) } : {}),
      status,
      ...(paymentAmount.trim() && Number(paymentAmount) > 0
        ? {
            initialPayment: {
              amount: Number(paymentAmount),
              method: paymentMethod,
              type: paymentType,
              transactionReference: paymentReference,
            },
          }
        : {}),
      deliveryFee: Number(deliveryFee),
      setupFee: Number(setupFee),
      discount: Number(discount),
      notes,
      items: items.map((item) => ({
        inventoryItemId: item.inventoryItemId,
        quantity: item.quantity,
        discount: item.discount,
        notes: item.notes,
      })),
    };

    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json().catch(() => null);
    setSubmitting(false);

    if (!response.ok) {
      const serverErrors = mapApiValidationErrors(result?.details);
      if (Object.keys(serverErrors).length > 0) {
        const firstField = Object.keys(serverErrors)[0];
        setValidationErrors(serverErrors);
        setActiveStep(getStepForField(firstField));
        setError(serverErrors[firstField]);
        focusValidationField(firstField);
      } else {
        setError(result?.message ?? "Unable to create booking.");
      }
      return;
    }

    setSuccess("Booking created successfully.");
    setItems([]);
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setCompany("");
    setAddress("");
    setSelectedCustomerId("");
    setCustomerSearch("");
    setEventDate("");
    setDeliveryDate("");
    setReturnDate("");
    setDepositAmount("");
    setDeliveryFee("0.00");
    setSetupFee("0.00");
    setDiscount("0.00");
    setPaymentAmount("");
    setPaymentType("RENTAL");
    setPaymentMethod(activeSettings.payment.acceptedMethods[0] ?? "CASH");
    setPaymentReference("");
    setNotes("");
    setActiveStep(0);
    window.localStorage.removeItem("partrix-booking-draft");
    toastSuccess(`Booking ${result?.booking?.bookingNumber ?? ""} created.`.replace("  ", " "));
    if (result?.booking?.id) {
      router.push(`/bookings/${result.booking.id}`);
    } else {
      router.refresh();
    }
  }

  const currentStep = steps[activeStep];

  return (
    <div>
      {/* Step indicator: compact on phones (current step + progress), full list on larger screens. */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-sm sm:hidden">
          <span className="font-semibold text-slate-900 dark:text-white">{currentStep.title}</span>
          <span className="text-slate-500 dark:text-slate-400">Step {activeStep + 1} of {steps.length}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 sm:hidden dark:bg-white/10">
          <div className="h-full rounded-full bg-cyan-500 transition-[width] duration-300" style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }} />
        </div>
        <ol className="hidden items-center gap-2 sm:flex" aria-label="Booking steps">
          {steps.map((step, index) => {
            const isDone = index < activeStep;
            const isActive = index === activeStep;
            return (
              <li key={step.key} className="flex min-w-0 flex-1 items-center gap-2" aria-current={isActive ? "step" : undefined}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${isActive ? "bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950" : isDone ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400"}`}>
                  {isDone ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : index + 1}
                </span>
                <span className={`truncate text-sm font-medium ${isActive ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
                  {step.title}
                </span>
                {index < steps.length - 1 ? <span className="h-px min-w-4 flex-1 bg-slate-200 dark:bg-white/10" aria-hidden /> : null}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {activeSettings.rental.allowPartialReturns ? "Partial returns are allowed for this workspace." : "Returns must be completed in full for this workspace."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            {currentStep.key === "customer" ? <UserRound className="h-4 w-4 text-cyan-600" /> : null}
            {currentStep.key === "details" ? <CalendarDays className="h-4 w-4 text-cyan-600" /> : null}
            {currentStep.key === "inventory" ? <Package className="h-4 w-4 text-cyan-600" /> : null}
            {currentStep.key === "pricing" ? <Sparkles className="h-4 w-4 text-cyan-600" /> : null}
            {currentStep.key === "payment" ? <CreditCard className="h-4 w-4 text-cyan-600" /> : null}
            {currentStep.key === "review" ? <CheckCircle2 className="h-4 w-4 text-cyan-600" /> : null}
            <span>{currentStep.title}</span>
          </div>
          <p className="text-sm text-slate-600 dark:text-zinc-400">{currentStep.description}</p>
        </div>

        {activeStep === 0 ? (
          <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex rounded-2xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                <button type="button" onClick={() => setCustomerMode("new")} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${customerMode === "new" ? "bg-cyan-500 text-white shadow-sm" : "text-zinc-600 dark:text-zinc-300"}`}>
                  New customer
                </button>
                <button type="button" onClick={() => setCustomerMode("existing")} className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${customerMode === "existing" ? "bg-cyan-500 text-white shadow-sm" : "text-zinc-600 dark:text-zinc-300"}`}>
                  Existing customer
                </button>
              </div>

              {customerMode === "existing" ? (
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Search customer
                    <input
                      ref={customerSearchRef}
                      value={customerSearch}
                      onChange={(event) => { setCustomerSearch(event.target.value); clearValidationError("customer"); }}
                      className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.customer ? "border-rose-400" : "border-zinc-200"}`}
                      placeholder="Type a name or email"
                      aria-invalid={Boolean(validationErrors.customer)}
                    />
                    {validationErrors.customer ? <p className="mt-2 text-sm text-rose-600">{validationErrors.customer}</p> : null}
                  </label>
                  <div className="space-y-2" aria-busy={customersLoading}>
                    {!customersLoading && filteredCustomers.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-zinc-200 px-3 py-3 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                        {customerSearch.trim() ? "No customers match this search." : "No customers yet. Switch to New customer to add one."}
                      </p>
                    ) : null}
                    {filteredCustomers.map((customer) => (
                      <button key={customer.id} type="button" onClick={() => { setSelectedCustomerId(customer.id); setPickedCustomer(customer); }} className={`flex w-full items-start justify-between rounded-2xl border px-3 py-3 text-left text-sm transition ${selectedCustomerId === customer.id ? "border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-400/30 dark:bg-cyan-400/10 dark:text-cyan-200" : "border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"}`}>
                        <span>
                          <span className="block font-semibold">{customer.firstName} {customer.lastName}</span>
                          <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">{customer.email ?? customer.phone ?? customer.company}</span>
                        </span>
                        <Circle className={`mt-1 h-4 w-4 ${selectedCustomerId === customer.id ? "text-cyan-600" : "text-zinc-400"}`} />
                      </button>
                    ))}
                  </div>
                  {selectedCustomer ? (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-200">
                      <p className="font-semibold">Selected: {selectedCustomer.firstName} {selectedCustomer.lastName}</p>
                      <p className="mt-1 text-xs">{selectedCustomer.email || selectedCustomer.phone || selectedCustomer.company || "Customer ready for booking"}</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    First name
                    <input ref={firstNameRef} value={firstName} onChange={(event) => { setFirstName(event.target.value); clearValidationError("firstName"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.firstName ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.firstName)} />
                    {validationErrors.firstName ? <p className="mt-2 text-sm text-rose-600">{validationErrors.firstName}</p> : null}
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Last name (optional)
                    <input value={lastName} onChange={(event) => setLastName(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Email
                    <input ref={emailRef} type="email" value={email} onChange={(event) => { setEmail(event.target.value); clearValidationError("email"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.email ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.email)} />
                    {validationErrors.email ? <p className="mt-2 text-sm text-rose-600">{validationErrors.email}</p> : null}
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Phone
                    <input ref={phoneRef} value={phone} onChange={(event) => { setPhone(event.target.value); clearValidationError("phone"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.phone ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.phone)} />
                    {validationErrors.phone ? <p className="mt-2 text-sm text-rose-600">{validationErrors.phone}</p> : null}
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 sm:col-span-2">
                    Company
                    <input value={company} onChange={(event) => setCompany(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 sm:col-span-2">
                    Address
                    <input value={address} onChange={(event) => setAddress(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
                  </label>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Quick guidance</p>
              <div className="mt-3 space-y-3 text-sm text-slate-600 dark:text-zinc-400">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-medium text-slate-900 dark:text-white">Fastest route</p>
                  <p className="mt-1">Choose an existing customer to skip repeated entry and keep the flow moving.</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-medium text-slate-900 dark:text-white">What comes next</p>
                  <p className="mt-1">After this step you’ll pick dates and the inventory for the rental.</p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {activeStep === 1 ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_0.72fr]">
            <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 sm:col-span-2">
                  Event date
                  <input ref={eventDateRef} type="date" value={eventDate} onChange={(event) => { setEventDate(event.target.value); clearValidationError("eventDate"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.eventDate ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.eventDate)} />
                  {validationErrors.eventDate ? <p className="mt-2 text-sm text-rose-600">{validationErrors.eventDate}</p> : null}
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Delivery date
                  <input ref={deliveryDateRef} type="date" value={deliveryDate} onChange={(event) => { setDeliveryDate(event.target.value); clearValidationError("deliveryDate"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.deliveryDate ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.deliveryDate)} />
                  {validationErrors.deliveryDate ? <p className="mt-2 text-sm text-rose-600">{validationErrors.deliveryDate}</p> : null}
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Return date
                  <input ref={returnDateRef} type="date" value={returnDate} onChange={(event) => { setReturnDate(event.target.value); clearValidationError("returnDate"); }} className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.returnDate ? "border-rose-400" : "border-zinc-200"}`} aria-invalid={Boolean(validationErrors.returnDate)} />
                  {validationErrors.returnDate ? <p className="mt-2 text-sm text-rose-600">{validationErrors.returnDate}</p> : null}
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 sm:col-span-2">
                  Booking status
                  <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100">
                    <option value="PENDING">Pending</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="IN_PROGRESS">In progress</option>
                  </select>
                </label>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Choose an event date and return date for a multi-day rental. Both dates are included ({bookingTotals.rentalDays} rental day{bookingTotals.rentalDays === 1 ? "" : "s"}).
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Rental notes</p>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-3 h-36 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100" placeholder="Add delivery instructions, setup details, or customer notes." />
            </div>
          </div>
        ) : null}

        {activeStep === 2 ? (
          <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-3">
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Search inventory
                <input
                  value={inventorySearch}
                  onChange={(event) => setInventorySearch(event.target.value)}
                  className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${validationErrors.items ? "border-rose-400" : "border-zinc-200"}`}
                  placeholder="Search by name, SKU or category"
                  aria-invalid={Boolean(validationErrors.items)}
                />
              </label>
              {inventoryLoading ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400">Checking availability for the selected dates…</div>
              ) : inventory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400">No inventory items are available in this workspace.</div>
              ) : filteredInventory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-400">No inventory matches that search.</div>
              ) : (
                filteredInventory.map((item) => (
                  <button key={item.id} type="button" onClick={() => addItemToPlan(item)} disabled={item.periodAvailableQuantity < 1} className="flex w-full items-start justify-between rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition hover:border-cyan-300 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{item.name}</span>
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] uppercase tracking-wider text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{item.sku}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">{item.category ?? "Inventory item"}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-zinc-500">
                        <span className="rounded-full bg-cyan-50 px-2 py-1 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-200">{item.periodAvailableQuantity} available for selected dates</span>
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-200">{formatAmount(item.rentalPrice, activeSettings)}</span>
                      </div>
                    </div>
                    <div className="ml-3 rounded-2xl bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-200">Add</div>
                  </button>
                ))
              )}
            </div>
            <div className={`rounded-2xl border bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 ${validationErrors.items ? "border-rose-300" : "border-zinc-200"}`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Selected items</p>
                <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{selectedItems.length}</span>
              </div>
              {validationErrors.items ? <p className="mt-2 text-sm text-rose-600">{validationErrors.items}</p> : null}
              <div className="mt-4 space-y-3">
                {selectedItems.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">No items selected yet. Tap any card to add it to the booking.</p>
                ) : (
                  selectedItems.map((item, index) => {
                    const inventoryItem = inventory.find((inventoryRow) => inventoryRow.id === item.inventoryItemId);
                    return (
                      <div key={`${item.inventoryItemId}-${index}`} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">{inventoryItem?.name ?? "Inventory item"}</p>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Qty {item.quantity}</p>
                          </div>
                          <button type="button" onClick={() => removeItem(index)} className="rounded-full p-1 text-zinc-500 transition hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                            Quantity
                            <NumberInput min={1} integer value={item.quantity} onValueChange={(quantity) => updateItem(index, { quantity })} className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
                          </label>
                          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                            Discount
                            <NumberInput min={0} step="0.01" value={item.discount} onValueChange={(discount) => updateItem(index, { discount })} className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
                          </label>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : null}

        {activeStep === 3 ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
            <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Items subtotal · {bookingTotals.rentalDays} day{bookingTotals.rentalDays === 1 ? "" : "s"}</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{formatAmount(bookingTotals.subtotal, activeSettings)}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Fees</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{formatAmount(Number(deliveryFee) + Number(setupFee), activeSettings)}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Refundable deposit</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{formatAmount(bookingTotals.deposit, activeSettings)}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Amount due now</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{formatAmount(bookingTotals.balance, activeSettings)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Discounts & fees</p>
              <div className="mt-4 space-y-3">
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Delivery fee
                  <input type="number" onFocus={selectAllOnFocus} min="0" step="0.01" value={deliveryFee} onChange={(event) => setDeliveryFee(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100" />
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Setup fee
                  <input type="number" onFocus={selectAllOnFocus} min="0" step="0.01" value={setupFee} onChange={(event) => setSetupFee(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100" />
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Booking discount
                  <input type="number" onFocus={selectAllOnFocus} min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100" />
                </label>
                <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Refundable deposit amount (optional)
                  <input
                    ref={depositAmountRef}
                    type="number" onFocus={selectAllOnFocus}
                    min="0"
                    max="9999999999.99"
                    step="0.01"
                    value={depositAmount}
                    onChange={(event) => {
                      setDepositAmount(event.target.value);
                      clearValidationError("depositAmount");
                    }}
                    className={`mt-2 w-full rounded-2xl border bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:bg-zinc-900 dark:text-zinc-100 ${validationErrors.depositAmount ? "border-rose-400" : "border-zinc-200 dark:border-zinc-800"}`}
                    aria-invalid={Boolean(validationErrors.depositAmount)}
                    placeholder={bookingTotals.defaultDeposit.toFixed(2)}
                  />
                  {validationErrors.depositAmount
                    ? <p className="mt-2 text-sm text-rose-600">{validationErrors.depositAmount}</p>
                    : <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Leave blank to use the default {activeSettings.deposit.requiredDepositPercent}% ({formatAmount(bookingTotals.defaultDeposit, activeSettings)}).</p>}
                </label>
              </div>
            </div>
          </div>
        ) : null}

        {activeStep === 4 ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_0.75fr]">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Deposit and payment overview</p>
              <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-zinc-400">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Refundable deposit</p>
                  <p className="mt-1">
                    {formatAmount(bookingTotals.deposit, activeSettings)}
                    {depositAmount.trim() ? " (custom amount)" : ` at the default ${activeSettings.deposit.requiredDepositPercent}%`}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Balance before payment</p>
                  <p className="mt-1">{formatAmount(bookingTotals.balance, activeSettings)}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Booking status</p>
                  <p className="mt-1">{status}</p>
                </div>
              </div>
            </div>
            <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Record a payment now</p>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                  Leave the amount blank if no payment has been received yet.
                </p>
              </div>
              <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Amount received
                <input
                  ref={paymentAmountRef}
                  type="number" onFocus={selectAllOnFocus}
                  min="0.01"
                  max="9999999999.99"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => {
                    setPaymentAmount(event.target.value);
                    clearValidationError("paymentAmount");
                  }}
                  className={`mt-2 w-full rounded-2xl border bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:bg-zinc-900 dark:text-zinc-100 ${validationErrors.paymentAmount ? "border-rose-400" : "border-zinc-200 dark:border-zinc-800"}`}
                  aria-invalid={Boolean(validationErrors.paymentAmount)}
                  aria-describedby={validationErrors.paymentAmount ? "booking-payment-amount-error" : undefined}
                />
                {validationErrors.paymentAmount ? <p id="booking-payment-amount-error" className="mt-2 text-sm text-rose-600">{validationErrors.paymentAmount}</p> : null}
              </label>

              {paymentAmount.trim() ? (
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Payment type
                    <select
                      value={paymentType}
                      onChange={(event) => setPaymentType(event.target.value as "RENTAL" | "SECURITY_DEPOSIT")}
                      className="mt-2 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="RENTAL">Rental payment</option>
                      <option value="SECURITY_DEPOSIT">Refundable deposit payment</option>
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Payment method
                    <select
                      ref={paymentMethodRef}
                      value={paymentMethod}
                      onChange={(event) => {
                        setPaymentMethod(event.target.value as PaymentMethod);
                        clearValidationError("paymentMethod");
                      }}
                      className={`mt-2 w-full rounded-2xl border bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:bg-zinc-900 dark:text-zinc-100 ${validationErrors.paymentMethod ? "border-rose-400" : "border-zinc-200 dark:border-zinc-800"}`}
                      aria-invalid={Boolean(validationErrors.paymentMethod)}
                    >
                      {paymentMethodOptions
                        .filter((method) => activeSettings.payment.acceptedMethods.includes(method.value))
                        .map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                    </select>
                    {validationErrors.paymentMethod ? <p className="mt-2 text-sm text-rose-600">{validationErrors.paymentMethod}</p> : null}
                  </label>
                  <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Transaction reference{activeSettings.payment.requireTransactionReference ? " (required)" : " (optional)"}
                    <input
                      ref={paymentReferenceRef}
                      value={paymentReference}
                      onChange={(event) => {
                        setPaymentReference(event.target.value);
                        clearValidationError("paymentReference");
                      }}
                      maxLength={160}
                      className={`mt-2 w-full rounded-2xl border bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 dark:bg-zinc-900 dark:text-zinc-100 ${validationErrors.paymentReference ? "border-rose-400" : "border-zinc-200 dark:border-zinc-800"}`}
                      aria-invalid={Boolean(validationErrors.paymentReference)}
                      aria-describedby={validationErrors.paymentReference ? "booking-payment-reference-error" : undefined}
                    />
                    {validationErrors.paymentReference ? <p id="booking-payment-reference-error" className="mt-2 text-sm text-rose-600">{validationErrors.paymentReference}</p> : null}
                  </label>
                </div>
              ) : null}

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <p className="font-semibold text-slate-900 dark:text-white">Balance after this payment</p>
                <p className="mt-1">{formatAmount(balanceAfterPayment, activeSettings)}</p>
              </div>
              {status === "CONFIRMED" ? (
                <p className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                  A payment must be recorded before this booking can be confirmed.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {activeStep === 5 ? (
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Booking summary</p>
              <div className="space-y-2 text-sm text-slate-600 dark:text-zinc-400">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Customer</p>
                  <p className="mt-1">{customerMode === "existing" && selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : `${firstName} ${lastName}`}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Dates</p>
                  <p className="mt-1">Event {eventDate || "Not set"} · Delivery {deliveryDate || "Not set"} · Return {returnDate || "Not set"}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Items</p>
                  <p className="mt-1">{selectedItems.length} selected item{selectedItems.length === 1 ? "" : "s"}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="font-semibold text-slate-900 dark:text-white">Pricing</p>
                  <p className="mt-1">
                    Subtotal {formatAmount(bookingTotals.subtotal, activeSettings)} · Refundable deposit {formatAmount(bookingTotals.deposit, activeSettings)} · Payment received {paymentAmountValue > 0 ? formatAmount(paymentAmountValue, activeSettings) : "None"} · Balance after payment {formatAmount(balanceAfterPayment, activeSettings)}
                  </p>
                  <p className="mt-1">Status {status}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Ready to create</p>
              <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-zinc-400">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  Your booking and any payment recorded above will be saved together.
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">You can still adjust quantities or fees from the previous steps before confirming.</div>
              </div>
            </div>
          </div>
        ) : null}

        {(error || success) ? (
          <div className="space-y-2">
            {error ? <div className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-200">{error}</div> : null}
            {success ? <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200">{success}</div> : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex flex-wrap gap-2">
            <PremiumButton type="button" variant="ghost" size="md" onClick={handlePrevious} disabled={activeStep === 0}>
              <ArrowLeft className="h-4 w-4" /> Previous
            </PremiumButton>
            <PremiumButton type="button" variant="secondary" size="md" onClick={saveDraft}>
              <Save className="h-4 w-4" /> Save draft
            </PremiumButton>
            <PremiumButton type="button" variant="ghost" size="md" onClick={clearForm}>
              <X className="h-4 w-4" /> Cancel
            </PremiumButton>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeStep < steps.length - 1 ? (
              <PremiumButton type="button" variant="primary" size="md" onClick={handleNext}>
                Next <ArrowRight className="h-4 w-4" />
              </PremiumButton>
            ) : (
              <PremiumButton type="submit" isLoading={submitting} variant="primary" size="md">
                {submitting ? "Creating booking..." : "Confirm booking"}
              </PremiumButton>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
