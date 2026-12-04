import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException } from "@/lib/apiErrors";
import { expensePayloadSchema, parseFinanceDateRange } from "@/lib/financeValidation";
import { hasPermission } from "@/lib/rolePolicy";
import { recordExpense, listExpensesPage } from "@/services/finance";
import { parsePageParams } from "@/lib/pagination";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  if (!hasPermission(user.role, "expenses:read")) return apiError("You do not have permission to view expenses.", 403);

  const url = new URL(request.url);
  const range = parseFinanceDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  if (!range.success) return apiError("Invalid date range.", 400, { fields: range.error.flatten().fieldErrors });

  try {
    const result = await listExpensesPage(range.start, range.end, parsePageParams(url.searchParams));
    return NextResponse.json({ expenses: result.items, total: result.total, page: result.page, pageSize: result.pageSize, pageCount: result.pageCount });
  } catch (error) {
    return apiErrorFromException(error, "Expenses could not be loaded.");
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const body = await request.json().catch(() => null);
  if (!body) return apiError("Invalid JSON payload", 400);
  const parsed = expensePayloadSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid expense data.", 400, { fields: parsed.error.flatten().fieldErrors });

  try {
    const expense = await recordExpense(parsed.data, user.id);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return apiErrorFromException(err, "Could not record expense.");
  }
}