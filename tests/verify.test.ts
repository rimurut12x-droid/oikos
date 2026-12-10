import { describe, expect, test } from "vitest";
import { amountAppears, markUnverified, receiptMismatch } from "@/lib/verify";
import type { ParseResult } from "@/lib/parse-schema";

describe("amountAppears", () => {
  test("k suffix means thousands, m means millions", () => {
    expect(amountAppears("rice 75k, oil 38k", 75000)).toBe(true);
    expect(amountAppears("rice 75k, oil 38k", 38000)).toBe(true);
    expect(amountAppears("car 1.2m", 1200000)).toBe(true);
  });
  test("plain and decimal forms", () => {
    expect(amountAppears("milk 2.50", 2.5)).toBe(true);
    expect(amountAppears("milk 2.5", 2.5)).toBe(true);
    expect(amountAppears("bread 3", 3)).toBe(true);
  });
  test("thousand separators both ways", () => {
    expect(amountAppears("tv 1,234.50", 1234.5)).toBe(true);
    expect(amountAppears("tv 1.234,50", 1234.5)).toBe(true);
  });
  test("invented amount is not found", () => {
    expect(amountAppears("milk and eggs", 2.5)).toBe(false);
    expect(amountAppears("eggs 3.00", 30)).toBe(false);
  });
});

describe("markUnverified", () => {
  const result: ParseResult = {
    kind: "purchases",
    items: [
      { name: "Eggs", qty: null, amount: 3, category: "groceries" },
      { name: "Milk", qty: null, amount: 2.5, category: "groceries" },
      { name: "Bread", qty: null, amount: null, category: "groceries" },
    ],
    split: null,
    receiptTotal: null,
  };
  test("flags amounts that are not in the text and keeps null amounts null", () => {
    const items = markUnverified(result, "milk, eggs 3.00, bread", "text");
    expect(items.map((i) => [i.name, i.amountCents, i.needsCheck])).toEqual([
      ["Eggs", 300, false],
      ["Milk", 250, true],
      ["Bread", null, true],
    ]);
  });
  test("photo amounts are not text-checked", () => {
    const items = markUnverified(result, "", "photo");
    expect(items[1].needsCheck).toBe(false);
  });
});

describe("receiptMismatch", () => {
  const items = [{ amountCents: 1000 }, { amountCents: 840 }] as never;
  test("returns both sums when off by more than a cent", () => {
    expect(receiptMismatch(items, 1958)).toEqual({ itemsCents: 1840, receiptCents: 1958 });
  });
  test("null when within a cent or no receipt total", () => {
    expect(receiptMismatch(items, 1841)).toBeNull();
    expect(receiptMismatch(items, null)).toBeNull();
  });
});
