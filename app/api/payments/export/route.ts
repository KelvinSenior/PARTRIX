import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError } from "@/lib/apiErrors";
import { hasPermission } from "@/lib/rolePolicy";
import { parseFinanceDateRange } from "@/lib/financeValidation";
import { listPayments } from "@/services/finance";
import { csvHeaders, toCsv } from "@/lib/csv";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  if (!hasPermission(user.role, "finance:read")) return apiError("You do not have permission to export payments.", 403);

  const url = new URL(request.url);
  const range = parseFinanceDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  if (!range.success) return apiError("Invalid date range.", 400, { fields: range.error.flatten().fieldErrors });

  const payments = await listPayments(range.start, range.end);

  const csv = toCsv(
    ["id", "bookingId", "bookingNumber", "amount", "type", "method", "status", "transactionReference", "processedAt", "notes", "createdAt"],
    payments.map((p) => [p.id, p.bookingId ?? "", p.bookingNumber ?? "", p.amount.toFixed(2), p.type, p.method, p.status, p.transactionReference ?? "", p.processedAt ?? "", p.notes ?? "", p.createdAt]),
  );
  return new NextResponse(csv, { status: 200, headers: csvHeaders("payments.csv") });
}
