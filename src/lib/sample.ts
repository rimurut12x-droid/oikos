/** A believable two-month sample, clearly marked sample. Never mixed with real entries. */
import { monthKey, previousMonth } from "./month";
import type { Category, Entry, Item } from "./types";

const it = (name: string, qty: string | null, cents: number, category: Category): Item => ({ name, qty, amountCents: cents, category, needsCheck: false });

export function makeSampleMonth(now: Date): Entry[] {
  const cur = monthKey(now);
  const prev = previousMonth(cur);
  const at = (month: string, day: number) => {
    const [y, m] = month.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, Math.min(day, 28), 10)).toISOString();
  };
  const entry = (id: string, month: string, day: number, items: Item[], split: Entry["split"] = null): Entry => ({
    id: `sample-${id}`, month, createdAt: at(month, day), source: "text", items, split, receiptTotalCents: null, sample: true,
  });
  return [
    entry("p1", prev, 3, [it("Rice", "5kg", 720, "groceries"), it("Cooking oil", "2L", 360, "groceries"), it("Dish soap", "2", 190, "household"), it("Eggs", "12 pcs", 290, "groceries")]),
    entry("p2", prev, 12, [it("Bus pass", null, 2500, "transport"), it("Electricity", null, 4200, "bills")]),
    entry("p3", prev, 20, [it("Dinner", null, 3000, "food-out")], { totalCents: 3000, people: 2, shareCents: 1500, names: ["Sam"] }),
    entry("c1", cur, 2, [it("Rice", "5kg", 750, "groceries"), it("Cooking oil", "2L", 380, "groceries"), it("Dish soap", "2", 220, "household"), it("Milk", "1L", 140, "groceries")]),
    entry("c2", cur, 5, [it("Bus pass", null, 2500, "transport"), it("Pharmacy", null, 870, "health")]),
    entry("c3", cur, 8, [it("Pizza night", null, 3600, "food-out")], { totalCents: 3600, people: 3, shareCents: 1200, names: ["Ana", "Ben"] }),
  ];
}
