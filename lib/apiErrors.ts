import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "@/lib/domainErrors";

export function apiError(
  message: string,
  status: number,
  details?: Record<string, unknown>,
) {
  return NextResponse.json({ message, details }, { status });
}

export function validationError(error: ZodError) {
  return apiError("Please check the highlighted fields.", 422, {
    fields: error.flatten().fieldErrors,
  });
}

export function prismaErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }

  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/**
 * Converts any thrown value into a safe API response.
 * Domain errors keep their message and status; known database errors map to
 * friendly messages; anything else is logged and hidden behind `fallback`.
 */
export function apiErrorFromException(
  error: unknown,
  fallback: string,
  fallbackStatus = 500,
  overrides: { conflict?: string; notFound?: string; linked?: string } = {},
) {
  if (error instanceof DomainError) {
    const details = "details" in error ? (error as { details?: Record<string, unknown> }).details : undefined;
    return apiError(error.message, error.status, details);
  }
  if (error instanceof ZodError) return validationError(error);

  switch (prismaErrorCode(error)) {
    case "P2002":
      return apiError(overrides.conflict ?? "A record with these details already exists.", 409);
    case "P2025":
      return apiError(overrides.notFound ?? "Record not found.", 404);
    case "P2003":
      return apiError(overrides.linked ?? "This record is linked to other records and cannot be changed.", 409);
    case "P2034":
      return apiError("Another change was saved at the same time. Please try again.", 409);
  }

  console.error(`[api] ${fallback}`, error);
  return apiError(fallback, fallbackStatus);
}
