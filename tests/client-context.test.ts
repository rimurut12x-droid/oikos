import { expect, test } from "vitest";
import { buildViewContext, localProgram } from "@/lib/client-context";
import { ViewContextSchema } from "@/lib/view-context";
import type { Entry } from "@/lib/types";

const e = (id: string, month: string, split = false): Entry => ({
  id, month, createdAt: `${month}-03T00:00:00.000Z`, source: "text", sample: false, receiptTotalCents: null,
  items: [{ name: "Rice", qty: null, amountCents: 750, category: "groceries", needsCheck: false }],
  split: split ? { totalCents: 3600, people: 3, shareCents: 1200, names: [] } : null,
});

test("context carries ids and months, never amounts, and passes the server schema", () => {
  const ctx = buildViewContext([e("a", "2026-11"), e("b", "2026-12", true)], { currency: "USD", budgetCents: null }, e("b", "2026-12", true), new Date(2026, 11, 10));
  expect(ctx.currentMonth).toBe("2026-12");
  expect(ctx.previousMonth).toBe("2026-11");
  expect(ctx.newEntry).toEqual({ id: "b", kind: "split" });
  expect(JSON.stringify(ctx)).not.toMatch(/750|1200|3600/);
  expect(ViewContextSchema.safeParse(ctx).success).toBe(true);
});

test("local fallback programs", () => {
  const ctx = buildViewContext([], { currency: "USD", budgetCents: null }, null, new Date(2026, 11, 10));
  expect(localProgram(ctx)).toContain('MonthRecap("2026-12")');
});
