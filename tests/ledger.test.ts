import { describe, expect, test } from "vitest";
import { toCents, formatMoney } from "@/lib/money";
import { monthKey, previousMonth } from "@/lib/month";
import { entryTotalCents, monthTotalCents, byCategory, compareMonths, budgetLine, priceNotes } from "@/lib/ledger";
import type { Entry, Item } from "@/lib/types";

const item = (name: string, cents: number | null, category: Item["category"] = "groceries", qty: string | null = null): Item => ({
  name, qty, amountCents: cents, category, needsCheck: false,
});
const entry = (id: string, month: string, items: Item[], extra: Partial<Entry> = {}): Entry => ({
  id, month, createdAt: `${month}-05T10:00:00.000Z`, source: "text", items, split: null, receiptTotalCents: null, sample: false, ...extra,
});

describe("money", () => {
  test("toCents rounds half away from zero", () => {
    expect(toCents(19.585)).toBe(1959);
    expect(toCents(7.5)).toBe(750);
  });
  test("formatMoney", () => expect(formatMoney(1958, "USD")).toBe("$19.58"));
});

describe("month", () => {
  test("monthKey uses local time", () => expect(monthKey(new Date(2026, 11, 31, 23, 30))).toBe("2026-12"));
  test("previousMonth wraps the year", () => expect(previousMonth("2026-01")).toBe("2025-12"));
});

describe("ledger", () => {
  const dec = entry("a", "2026-12", [item("Rice", 750), item("Soap", 220, "household"), item("Milk", null)]);
  const split = entry("b", "2026-12", [item("Dinner", 3600, "food-out")], { split: { totalCents: 3600, people: 3, shareCents: 1200, names: [] } });
  const nov = entry("c", "2026-11", [item("Rice", 700)]);

  test("null amounts are excluded from totals", () => expect(entryTotalCents(dec)).toBe(970));
  test("a split counts only the user's share", () => expect(entryTotalCents(split)).toBe(1200));
  test("month total", () => expect(monthTotalCents([dec, split, nov], "2026-12")).toBe(2170));
  test("sample entries excluded unless asked", () => {
    const s = entry("s", "2026-12", [item("X", 500)], { sample: true });
    expect(monthTotalCents([dec, s], "2026-12")).toBe(970);
    expect(monthTotalCents([dec, s], "2026-12", { includeSample: true })).toBe(1470);
  });
  test("byCategory sorted desc", () => {
    expect(byCategory([dec, split], "2026-12").map((r) => r.category)).toEqual(["food-out", "groceries", "household"]);
  });
  test("compare with an empty previous month", () => {
    const r = compareMonths([dec], "2026-12", "2026-11");
    expect(r.totals).toEqual({ aCents: 970, bCents: 0, deltaCents: 970 });
    expect(r.rows.every((x) => x.bCents === 0)).toBe(true);
  });
  test("budget line without a budget", () => {
    expect(budgetLine([dec], "2026-12", { currency: "USD", budgetCents: null })).toEqual({ spentCents: 970, budgetCents: null, leftCents: null });
  });
  test("budget line with a budget", () => {
    expect(budgetLine([dec], "2026-12", { currency: "USD", budgetCents: 1500 }).leftCents).toBe(530);
  });
  test("priceNotes compares the same item and quantity", () => {
    const before = entry("p", "2026-11", [item("Dish soap", 190, "household", "2"), item("Eggs", 280, "groceries", "6 pcs")]);
    const now = entry("n", "2026-12", [item("dish soaps", 220, "household", "2"), item("Eggs", 300, "groceries", "12 pcs")]);
    expect(priceNotes([before, now], "n")).toEqual([{ item: "dish soaps", nowCents: 220, beforeCents: 190, month: "2026-11" }]);
  });
});
