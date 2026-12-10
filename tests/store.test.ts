import { beforeEach, describe, expect, test } from "vitest";
import { useOikos } from "@/lib/store";
import { monthTotalCents } from "@/lib/ledger";

const NOW = new Date(2026, 11, 10, 12, 0);
const parsed = {
  items: [
    { name: "Rice", qty: "5kg", amountCents: 750, category: "groceries" as const, needsCheck: false },
    { name: "Soap", qty: null, amountCents: 220, category: "household" as const, needsCheck: false },
  ],
  split: null,
  receiptTotalCents: null,
  source: "text" as const,
};

beforeEach(() => {
  localStorage.clear();
  useOikos.setState(useOikos.getInitialState());
});

describe("store", () => {
  test("addEntry assigns the month from now", () => {
    const e = useOikos.getState().addEntry(parsed, NOW);
    expect(e.month).toBe("2026-12");
    expect(useOikos.getState().entries).toHaveLength(1);
  });

  test("updateItem changes totals", () => {
    const e = useOikos.getState().addEntry(parsed, NOW);
    useOikos.getState().updateItem(e.id, 0, { amountCents: 800 });
    expect(monthTotalCents(useOikos.getState().entries, "2026-12")).toBe(1020);
  });

  test("updateItem clears needsCheck once the user sets an amount", () => {
    const e = useOikos.getState().addEntry({ ...parsed, items: [{ ...parsed.items[0], amountCents: null, needsCheck: true }] }, NOW);
    useOikos.getState().updateItem(e.id, 0, { amountCents: 500 });
    expect(useOikos.getState().entries[0].items[0].needsCheck).toBe(false);
  });

  test("undoLast removes the newest entry", () => {
    useOikos.getState().addEntry(parsed, NOW);
    const second = useOikos.getState().addEntry(parsed, new Date(2026, 11, 11));
    useOikos.getState().undoLast();
    expect(useOikos.getState().entries.map((e) => e.id)).not.toContain(second.id);
    expect(useOikos.getState().entries).toHaveLength(1);
  });

  test("split entry stores the user's share", () => {
    const e = useOikos.getState().addEntry({ ...parsed, items: [{ ...parsed.items[0], name: "Dinner", amountCents: 3600 }], split: { totalCents: 3600, people: 3, names: [] } }, NOW);
    expect(e.split?.shareCents).toBe(1200);
  });

  test("sample month loads only sample entries and clears cleanly", () => {
    const real = useOikos.getState().addEntry(parsed, NOW);
    useOikos.getState().loadSample(NOW);
    const all = useOikos.getState().entries;
    expect(all.filter((e) => e.sample).length).toBeGreaterThan(3);
    expect(new Set(all.filter((e) => e.sample).map((e) => e.month))).toEqual(new Set(["2026-12", "2026-11"]));
    useOikos.getState().clearSample();
    expect(useOikos.getState().entries.map((e) => e.id)).toEqual([real.id]);
  });

  test("exportCsv has a header and one row per item", () => {
    useOikos.getState().addEntry(parsed, NOW);
    const lines = useOikos.getState().exportCsv().trim().split("\n");
    expect(lines[0]).toBe("date_utc,month,item,qty,amount,category,sample");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("Rice");
  });

  test("persists to localStorage", () => {
    useOikos.getState().addEntry(parsed, NOW);
    expect(localStorage.getItem("oikos:v1")).toContain("Rice");
  });
});
