import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError } from "@/lib/apiErrors";
import { hasPermission } from "@/lib/rolePolicy";
import { parseFinanceDateRange } from "@/lib/financeValidation";
import { iterateExpenses } from "@/services/finance";
import { csvHeaders, csvStream } from "@/lib/csv";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  if (!hasPermission(user.role, "expenses:read")) return apiError("You do not have permission to export expenses.", 403);

  const url = new URL(request.url);
  const range = parseFinanceDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  if (!range.success) return apiError("Invalid date range.", 400, { fields: range.error.flatten().fieldErrors });

  // Resolve access before streaming starts (see iterateExpenses).
  const expenses = await iterateExpenses(range.start, range.end);
  async function* rows() {
    for await (const e of expenses) {
      yield [e.id, e.bookingId ?? "", e.category, e.amount.toFixed(2), e.vendor ?? "", e.incurredAt, e.notes ?? "", e.createdAt];
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(
    csvStream(["id", "bookingId", "category", "amount", "vendor", "incurredAt", "notes", "createdAt"], rows()),
    { status: 200, headers: csvHeaders(`expenses-${stamp}.csv`) },
  );
}
