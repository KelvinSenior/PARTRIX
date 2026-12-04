import { describe, expect, it } from "vitest";
import { iterateInBatches, pageHref, parsePageParams, toPageRequest, toPaginated } from "@/lib/pagination";

describe("pagination helpers", () => {
  it("normalises bad input and caps page size", () => {
    expect(toPageRequest({ page: "-3", pageSize: "abc" })).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
    expect(toPageRequest({ page: "3", pageSize: "500" })).toEqual({ page: 3, pageSize: 100, skip: 200, take: 100 });
  });

  it("reads prefixed keys from query params", () => {
    const params = new URLSearchParams("paymentsPage=2");
    expect(parsePageParams(params, { pageKey: "paymentsPage", defaultPageSize: 10 })).toMatchObject({ page: 2, skip: 10, take: 10 });
    expect(parsePageParams({ page: ["4"] })).toMatchObject({ page: 4 });
  });

  it("computes the page count", () => {
    expect(toPaginated([1, 2], 41, { page: 1, pageSize: 20 }).pageCount).toBe(3);
    expect(toPaginated([], 0, { page: 1, pageSize: 20 }).pageCount).toBe(1);
  });

  it("builds page links that keep other filters", () => {
    expect(pageHref("/bookings", { q: "ann", status: "PENDING", page: "4" }, 2)).toBe("/bookings?q=ann&status=PENDING&page=2");
    expect(pageHref("/bookings", { q: "ann" }, 1)).toBe("/bookings?q=ann");
  });

  it("walks every batch until a short one", async () => {
    const rows = Array.from({ length: 2500 }, (_, index) => index);
    const seen: number[] = [];
    for await (const row of iterateInBatches(async (skip, take) => rows.slice(skip, skip + take))) seen.push(row);
    expect(seen).toHaveLength(2500);
  });
});
