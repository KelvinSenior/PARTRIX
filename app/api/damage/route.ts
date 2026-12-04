import { NextResponse } from "next/server";
import { createDamageReport, listDamageReports } from "@/services/damage";
import { parsePageParams } from "@/lib/pagination";
import { createDamageSchema } from "@/lib/damageValidation";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  try {
    const result = await listDamageReports(parsePageParams(new URL(request.url).searchParams));
    return NextResponse.json(result);
  } catch (error) {
    return apiErrorFromException(error, "Damage reports could not be loaded.");
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const body = await request.json().catch(() => null);
  const parsed = createDamageSchema.safeParse(body);

  if (!parsed.success) {
    return validationError(parsed.error);
  }

  try {
    const dr = await createDamageReport(parsed.data, user.id);
    return NextResponse.json({ damage: dr }, { status: 201 });
  } catch (error) {
    return apiErrorFromException(error, "Damage report could not be created.");
  }
}
