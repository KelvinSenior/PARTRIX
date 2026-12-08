import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError } from "@/lib/apiErrors";
import { hasPermission } from "@/lib/rolePolicy";
import { parseFinanceDateRange } from "@/lib/financeValidation";
import { iteratePayments } from "@/services/finance";
import { csvHeaders, csvStream } from "@/lib/csv";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  if (!hasPermission(user.role, "finance:read")) return apiError("You do not have permission to export payments.", 403);

  const url = new URL(request.url);
  const range = parseFinanceDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  if (!range.success) return apiError("Invalid date range.", 400, { fields: range.error.flatten().fieldErrors });

  // Resolve access before streaming starts (see iteratePayments).
  const payments = await iteratePayments(range.start, range.end);
  async function* rows() {
    for await (const p of payments) {
      yield [p.id, p.bookingId ?? "", p.bookingNumber ?? "", p.customerName ?? "", p.amount.toFixed(2), p.type, p.method, p.status, p.transactionReference ?? "", p.processedAt ?? "", p.notes ?? "", p.createdAt];
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(
    csvStream(["id", "bookingId", "bookingNumber", "customer", "amount", "type", "method", "status", "transactionReference", "processedAt", "notes", "createdAt"], rows()),
    { status: 200, headers: csvHeaders(`payments-${stamp}.csv`) },
  );
}
