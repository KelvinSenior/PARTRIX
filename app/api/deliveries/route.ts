import { NextResponse } from "next/server";
import { deliveryPayloadSchema } from "@/lib/deliveryValidation";
import { createDelivery, listDeliveries } from "@/services/delivery";
import { parsePageParams } from "@/lib/pagination";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  try {
    const result = await listDeliveries(parsePageParams(new URL(request.url).searchParams));
    return NextResponse.json({ deliveries: result.items, total: result.total, page: result.page, pageSize: result.pageSize, pageCount: result.pageCount });
  } catch (err) {
    return apiErrorFromException(err, "Failed to list deliveries.");
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const body = await request.json().catch(() => null);
  const parsed = deliveryPayloadSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const created = await createDelivery(parsed.data);
    return NextResponse.json({ delivery: created }, { status: 201 });
  } catch (err) {
    return apiErrorFromException(err, "Failed to create delivery.");
  }
}
