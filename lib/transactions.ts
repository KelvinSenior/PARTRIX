import type { Prisma } from "@/app/generated/prisma";
import { prisma } from "@/lib/prisma";

const SERIALIZATION_FAILURE = "P2034";
const MAX_ATTEMPTS = 3;

/**
 * Runs an operation in a SERIALIZABLE transaction, retrying on serialization
 * conflicts. Use it for any read-modify-write on balances or stock counters.
 */
export async function runSerializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: "Serializable",
        timeout: 20000,
        maxWait: 20000,
      });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : null;
      if (code !== SERIALIZATION_FAILURE || attempt === MAX_ATTEMPTS) throw error;
    }
  }
  throw new Error("Transaction could not be completed.");
}

/** Booking statuses whose stored balance is no longer collectable. */
export const CLOSED_BOOKING_STATUSES = ["CANCELLED", "NO_SHOW"] as const;
