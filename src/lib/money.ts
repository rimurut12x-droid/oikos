/** Money is kept as integer minor units (cents); these helpers convert at the edges. */
export function toCents(amount: number): number {
  const scaled = Math.abs(amount) * 100;
  // Nudge by a tiny epsilon so 19.585 (stored as 19.58499…) rounds up as written.
  const cents = Math.round(scaled + 1e-7);
  return amount < 0 ? -cents : cents;
}

export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/**
 * Read an amount a person typed. Returns cents, null for an empty field, or undefined when it
 * can't be read. "1,234.50" and "1.234,50" both work; a lone comma followed by three digits is a
 * thousands separator ("1,500"), otherwise a lone comma is the decimal mark ("2,5").
 */
export function parseAmountInput(raw: string): number | null | undefined {
  const s = raw.trim().replace(/[^\d.,-]/g, "");
  if (raw.trim() === "") return null;
  if (!/\d/.test(s)) return undefined;
  let n: string;
  if (s.includes(".") && s.includes(",")) {
    n = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    n = parts.length === 2 && parts[1].length !== 3 ? parts.join(".") : parts.join("");
  } else {
    const parts = s.split(".");
    n = parts.length > 2 ? parts.join("") : s;
  }
  const v = Number(n);
  return Number.isFinite(v) ? toCents(v) : undefined;
}
