/** Pure aggregates over stored entries. Every number Oikos shows comes from here. */
import type { Category, Entry, Settings } from "./types";

type Opts = { includeSample?: boolean };

const inMonth = (entries: Entry[], month: string, opts: Opts = {}) =>
  entries.filter((e) => e.month === month && (opts.includeSample || !e.sample));

export function itemsTotalCents(e: Entry): number {
  return e.items.reduce((sum, i) => sum + (i.amountCents ?? 0), 0);
}

/** What this entry adds to the month: the user's share for a split, else the item sum. */
export function entryTotalCents(e: Entry): number {
  return e.split ? e.split.shareCents : itemsTotalCents(e);
}

export function monthTotalCents(entries: Entry[], month: string, opts: Opts = {}): number {
  return inMonth(entries, month, opts).reduce((sum, e) => sum + entryTotalCents(e), 0);
}

export function byCategory(entries: Entry[], month: string, opts: Opts = {}): { category: Category; cents: number }[] {
  const totals = new Map<Category, number>();
  for (const e of inMonth(entries, month, opts)) {
    if (e.split) {
      const cat = e.items[0]?.category ?? "other";
      totals.set(cat, (totals.get(cat) ?? 0) + e.split.shareCents);
      continue;
    }
    for (const i of e.items) totals.set(i.category, (totals.get(i.category) ?? 0) + (i.amountCents ?? 0));
  }
  return [...totals].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents);
}

export function compareMonths(entries: Entry[], a: string, b: string, opts: Opts = {}) {
  const inA = new Map(byCategory(entries, a, opts).map((r) => [r.category, r.cents]));
  const inB = new Map(byCategory(entries, b, opts).map((r) => [r.category, r.cents]));
  const cats = [...new Set([...inA.keys(), ...inB.keys()])];
  const rows = cats
    .map((category) => {
      const aCents = inA.get(category) ?? 0;
      const bCents = inB.get(category) ?? 0;
      return { category, aCents, bCents, deltaCents: aCents - bCents };
    })
    .sort((x, y) => y.aCents - x.aCents);
  const aCents = monthTotalCents(entries, a, opts);
  const bCents = monthTotalCents(entries, b, opts);
  return { rows, totals: { aCents, bCents, deltaCents: aCents - bCents } };
}

export function budgetLine(entries: Entry[], month: string, settings: Settings, opts: Opts = {}) {
  const spentCents = monthTotalCents(entries, month, opts);
  const budgetCents = settings.budgetCents;
  return { spentCents, budgetCents, leftCents: budgetCents === null ? null : budgetCents - spentCents };
}

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim().replace(/s\b/g, "");
}

/** Items in this entry that cost something different the last time the same item and quantity were bought. */
export function priceNotes(entries: Entry[], entryId: string) {
  const target = entries.find((e) => e.id === entryId);
  if (!target) return [];
  const earlier = entries
    .filter((e) => e.id !== entryId && e.createdAt <= target.createdAt && !e.split)
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const notes: { item: string; nowCents: number; beforeCents: number; month: string }[] = [];
  for (const it of target.items) {
    if (it.amountCents === null) continue;
    for (const e of earlier) {
      const prev = e.items.find((p) => normalizeName(p.name) === normalizeName(it.name) && (p.qty ?? "") === (it.qty ?? "") && p.amountCents !== null);
      if (prev) {
        if (prev.amountCents !== it.amountCents) notes.push({ item: it.name, nowCents: it.amountCents, beforeCents: prev.amountCents!, month: e.month });
        break;
      }
    }
  }
  return notes;
}
