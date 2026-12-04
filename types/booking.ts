import type { PaymentMethod } from "@/types/finance";

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface BookingItemPayload {
  inventoryItemId: string;
  quantity: number;
  discount: number;
  notes?: string;
}

export interface BookingCustomerPayload {
  id?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  address?: string | null;
}

export interface BookingPayload {
  customer: BookingCustomerPayload;
  eventDate: string;
  deliveryDate?: string | null;
  returnDate?: string | null;
  depositAmount?: number;
  status: BookingStatus;
  deliveryFee: number;
  setupFee: number;
  discount: number;
  initialPayment?: {
    amount: number;
    method: PaymentMethod;
    type?: "RENTAL" | "SECURITY_DEPOSIT";
    transactionReference?: string;
  };
  notes?: string;
  items: BookingItemPayload[];
}

export interface BookingItemDTO {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
  returnedQuantity: number;
  notes: string | null;
}

export interface BookingDTO {
  id: string;
  bookingNumber: string;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    company: string | null;
    address: string | null;
  };
  eventDate: string;
  deliveryDate: string | null;
  returnDate: string | null;
  status: BookingStatus;
  notes: string | null;
  deliveryFee: number;
  setupFee: number;
  discount: number;
  totalAmount: number;
  depositAmount: number;
  depositPaid: number;
  depositRefunded: number;
  depositOutstanding: number;
  depositStatus:
    | "PENDING"
    | "PAID"
    | "HELD"
    | "REFUNDED"
    | "PARTIALLY_REFUNDED"
    | "FORFEITED";
  refundStatus: "NONE" | "REQUESTED" | "APPROVED" | "PARTIAL" | "FORFEITED";
  balanceDue: number;
  bookingItems: BookingItemDTO[];
  createdAt: string;
  updatedAt: string;
}

/** Row shape for booking lists (no line items). */
export interface BookingSummaryDTO {
  id: string;
  bookingNumber: string;
  customer: { id: string; firstName: string; lastName: string; email: string | null };
  eventDate: string;
  returnDate: string | null;
  status: BookingStatus;
  totalAmount: number;
  balanceDue: number;
  itemCount: number;
}

export interface BookingListFilters {
  search?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number | string;
  pageSize?: number | string;
}

export interface BookingListResponse {
  bookings: BookingSummaryDTO[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface BookingReturnPayload {
  returnItems: Array<{
    bookingItemId: string;
    quantity: number;
    damagedQuantity?: number;
  }>;
}
