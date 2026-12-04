"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import CustomerForm from "@/components/customers/CustomerForm";
import { toastError, toastSuccess } from "@/components/ui/Toast";
import { appCard } from "@/lib/appStyles";

type CustomerFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  address: string;
  notes: string;
};

export default function EditCustomerForm({ customerId, initialData }: { customerId: string; initialData: CustomerFormValues }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(data: Record<string, unknown>) {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message || "Failed to update customer");
      }

      toastSuccess("Customer updated successfully.");
      router.push(`/customers/${customerId}`);
      router.refresh();
    } catch (err) {
      toastError((err as Error).message ?? "Failed to update customer");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className={`max-w-2xl ${appCard}`}>
      <CustomerForm initialData={initialData} onSubmit={handleSubmit} isLoading={isLoading} />
    </div>
  );
}
