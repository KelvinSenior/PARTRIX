import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException } from "@/lib/apiErrors";
import { hasPermission } from "@/lib/rolePolicy";
import { getFinanceSummary } from "@/services/finance";
import { getOrganizationSettings } from "@/services/settings";
import { parseFinanceDateRange } from "@/lib/financeValidation";
import { buildFinanceReportPdf } from "@/services/financeReport";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  if (!hasPermission(user.role, "finance:read")) return apiError("You do not have permission to view financial reports.", 403);

  const url = new URL(request.url);
  const range = parseFinanceDateRange(url.searchParams.get("start"), url.searchParams.get("end"));
  if (!range.success) return apiError("Invalid date range.", 400, { fields: range.error.flatten().fieldErrors });

  try {
    const [summary, settings] = await Promise.all([
      getFinanceSummary(range.start, range.end),
      getOrganizationSettings(),
    ]);
    const pdf = buildFinanceReportPdf({ summary, settings, start: range.start, end: range.end });
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="finance-report-${stamp}.pdf"`,
        "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    return apiErrorFromException(error, "The finance report could not be generated.");
  }
}
