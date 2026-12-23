/** Checks that amounts the model extracted really appear in what the user wrote. */
import { toCents } from "./money";
import type { Item } from "./types";
import type { ParseResult } from "./parse-schema";

const TOKEN = /(\d(?:(?![km]\b)[\d.,])*)\s*(k|m)?\b/gi;
const MULT: Record<string, number> = { k: 1e3, m: 1e6 };

/** Every value a numeric token could mean, given either thousand-separator convention. */
function readings(raw: string): number[] {
  const s = raw.replace(/[.,]$/, "");
  const out = new Set<number>();
  const hasDot = s.includes(".");
  const hasComma = s.includes(",");
  if (hasDot && hasComma) {
    const decimalIsComma = s.lastIndexOf(",") > s.lastIndexOf(".");
    const n = decimalIsComma ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    out.add(Number(n));
  } else if (hasDot || hasComma) {
    const sep = hasDot ? "." : ",";
    out.add(Number(s.split(sep).join(""))); // separator = thousands
    if (s.split(sep).length === 2) out.add(Number(s.replace(sep, "."))); // separator = decimal
  } else {
    out.add(Number(s));
  }
  return [...out].filter((n) => Number.isFinite(n));
}

export function amountAppears(text: string, amount: number): boolean {
  for (const m of text.matchAll(TOKEN)) {
    const mult = m[2] ? MULT[m[2].toLowerCase()] : 1;
    for (const v of readings(m[1])) {
      if (Math.abs(v * mult - amount) < 0.005) return true;
    }
  }
  return false;
}

/** Turn parsed items into stored items; text amounts not found in the text get needsCheck. */
export function markUnverified(result: ParseResult, text: string, source: "text" | "photo"): Item[] {
  return result.items.map((i) => ({
    name: i.name,
    qty: i.qty,
    amountCents: i.amount === null ? null : toCents(i.amount),
    category: i.category,
    needsCheck: i.amount === null || (source === "text" && !amountAppears(text, i.amount)),
  }));
}

export function receiptMismatch(items: Pick<Item, "amountCents">[], receiptTotalCents: number | null) {
  if (receiptTotalCents === null) return null;
  const itemsCents = items.reduce((s, i) => s + (i.amountCents ?? 0), 0);
  return Math.abs(itemsCents - receiptTotalCents) > 1 ? { itemsCents, receiptCents: receiptTotalCents } : null;
}
