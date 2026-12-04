import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";
import { bookingPayloadSchema } from "@/lib/bookingValidation";
import { createBooking, listBookingOptions, listBookings } from "@/services/booking";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("You must be signed in to manage bookings.", 401);
  }

  const url = new URL(request.url);
  try {
    if (url.searchParams.get("view") === "options") {
      const bookings = await listBookingOptions({
        needsDelivery: url.searchParams.get("needsDelivery") === "1",
        search: url.searchParams.get("q") ?? undefined,
      });
      return NextResponse.json({ bookings });
    }

    const result = await listBookings();
    return NextResponse.json(result);
  } catch (error) {
    return apiErrorFromException(error, "Bookings could not be loaded.");
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("You must be signed in to manage bookings.", 401);
  }

  const body = await request.json().catch(() => null);
  const payload = bookingPayloadSchema.safeParse(body);

  if (!payload.success) {
    return validationError(payload.error);
  }

  try {
    const booking = await createBooking(payload.data);
    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    return apiErrorFromException(error, "Booking could not be created.");
  }
}
