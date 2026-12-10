"use client";
/**
 * Oikos views. The model only chooses which of these to show and for which id or month.
 * Every number here is read from the browser store and computed by src/lib/ledger.ts.
 */
import { useState, type ReactNode } from "react";
import { useOikos } from "@/lib/store";
import { formatMoney, parseAmountInput } from "@/lib/money";
import { monthLabel } from "@/lib/month";
import { budgetLine, byCategory, compareMonths, entryTotalCents, itemsTotalCents, monthTotalCents, priceNotes } from "@/lib/ledger";
import { receiptMismatch } from "@/lib/verify";
import type { Entry } from "@/lib/types";

const CATEGORY_LABEL: Record<string, string> = {
  groceries: "Groceries",
  household: "Household",
  "food-out": "Eating out",
  transport: "Transport",
  bills: "Bills",
  health: "Health",
  other: "Other",
};

function useMoney() {
  const currency = useOikos((s) => s.settings.currency);
  return (cents: number) => formatMoney(cents, currency);
}

function useEntry(id: string): Entry | undefined {
  return useOikos((s) => s.entries.find((e) => e.id === id));
}

export function Gone() {
  return <p className="oi-note oi-muted">That record is no longer here. It may have been undone or cleared.</p>;
}

function SampleTag({ show }: { show: boolean }) {
  return show ? <span className="oi-tag oi-tag-sample">sample</span> : null;
}

export function ReplyView({ children }: { children: ReactNode }) {
  return <div className="oi-reply">{children}</div>;
}

function AmountCell({ entryId, index, cents }: { entryId: string; index: number; cents: number | null }) {
  const updateItem = useOikos((s) => s.updateItem);
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (cents === null ? "" : (cents / 100).toFixed(2));
  const [bad, setBad] = useState(false);
  const commit = () => {
    if (draft === null) return;
    const cents = parseAmountInput(draft);
    if (cents === undefined) return setBad(true); // keep what they typed; don't guess
    setBad(false);
    updateItem(entryId, index, { amountCents: cents });
    setDraft(null);
  };
  return (
    <input
      className="oi-amount"
      inputMode="decimal"
      aria-label="Amount"
      aria-invalid={bad || undefined}
      title={bad ? "Use a number like 12.50 or 1,250.00" : undefined}
      placeholder="—"
      value={shown}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
    />
  );
}

export function EntryTableView({ entryId }: { entryId: string }) {
  const entry = useEntry(entryId);
  const money = useMoney();
  const undo = useOikos((s) => s.deleteEntry);
  if (!entry) return <Gone />;
  const total = itemsTotalCents(entry);
  const unchecked = entry.items.filter((i) => i.amountCents === null).length;
  const mismatch = receiptMismatch(entry.items, entry.receiptTotalCents);
  return (
    <section className="oi-card" aria-label="Purchases">
      <header className="oi-card-head">
        <h3>{entry.source === "photo" ? "From your receipt" : "Added"}</h3>
        <SampleTag show={entry.sample} />
      </header>
      <table className="oi-table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Qty</th>
            <th scope="col" className="oi-num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {entry.items.map((it, i) => (
            <tr key={i} className={it.needsCheck ? "oi-check" : undefined}>
              <td>
                {it.name}
                {it.needsCheck && <span className="oi-tag oi-tag-check">check this</span>}
                <span className="oi-cat">{CATEGORY_LABEL[it.category]}</span>
              </td>
              <td className="oi-qty">{it.qty ?? ""}</td>
              <td className="oi-num">
                <AmountCell entryId={entry.id} index={i} cents={it.amountCents} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>Total</th>
            <td className="oi-num">
              <strong data-total>{money(total)}</strong>
            </td>
          </tr>
        </tfoot>
      </table>
      {unchecked > 0 && (
        <p className="oi-note">
          {unchecked === 1 ? "One item has no amount" : `${unchecked} items have no amount`}, so the total leaves it out. Tap the amount to add it.
        </p>
      )}
      {mismatch && (
        <p className="oi-note oi-warn">
          Items add up to {money(mismatch.itemsCents)} but the receipt says {money(mismatch.receiptCents)}. Worth a second look.
        </p>
      )}
      {!entry.sample && (
        <button type="button" className="oi-link" onClick={() => undo(entry.id)}>
          Undo this entry
        </button>
      )}
    </section>
  );
}

export function SplitView({ entryId }: { entryId: string }) {
  const entry = useEntry(entryId);
  const money = useMoney();
  const undo = useOikos((s) => s.deleteEntry);
  if (!entry || !entry.split) return <Gone />;
  const { totalCents, people, shareCents, names } = entry.split;
  const others = Array.from({ length: Math.max(people - 1, 0) }, (_, i) => names[i] ?? `Person ${i + 2}`);
  return (
    <section className="oi-card" aria-label="Split">
      <header className="oi-card-head">
        <h3>{entry.items[0]?.name ?? "Shared bill"}, split {people} ways</h3>
        <SampleTag show={entry.sample} />
      </header>
      <table className="oi-table">
        <tbody>
          <tr className="oi-you-row">
            <th scope="row">You</th>
            <td className="oi-num">
              <strong data-total>{money(shareCents)}</strong>
            </td>
          </tr>
          {others.map((n) => (
            <tr key={n}>
              <th scope="row">{n}</th>
              <td className="oi-num">{money(shareCents)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Whole bill</th>
            <td className="oi-num">{money(totalCents)}</td>
          </tr>
        </tfoot>
      </table>
      {entry.split.needsCheck && (
        <p className="oi-note oi-warn">Check the bill and the number of people: they don&apos;t match what you wrote exactly.</p>
      )}
      <p className="oi-note oi-muted">Only your share counts toward this month.</p>
      {!entry.sample && (
        <button type="button" className="oi-link" onClick={() => undo(entry.id)}>
          Undo this entry
        </button>
      )}
    </section>
  );
}

export function PriceNotesView({ entryId }: { entryId: string }) {
  const entries = useOikos((s) => s.entries);
  const money = useMoney();
  const notes = priceNotes(entries, entryId);
  if (notes.length === 0) return null;
  return (
    <ul className="oi-pricenotes" aria-label="Price changes">
      {notes.map((n) => {
        const up = n.nowCents > n.beforeCents;
        return (
          <li key={`${n.item}-${n.month}-${n.nowCents}`} className={up ? "oi-up" : "oi-down"}>
            <strong>{n.item}</strong> {up ? "costs more" : "costs less"} than in {monthLabel(n.month)}: {money(n.nowCents)} now, {money(n.beforeCents)} then.
          </li>
        );
      })}
    </ul>
  );
}

export function MonthRecapView({ month }: { month: string }) {
  const entries = useOikos((s) => s.entries);
  const money = useMoney();
  const hasSample = entries.some((e) => e.sample && e.month === month);
  const list = entries.filter((e) => e.month === month && (hasSample || !e.sample)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = monthTotalCents(entries, month, { includeSample: hasSample });
  return (
    <section className="oi-card" aria-label="Month so far">
      <header className="oi-card-head">
        <h3>{monthLabel(month)} so far</h3>
        <SampleTag show={hasSample} />
      </header>
      <p className="oi-big">
        <strong data-total>{money(total)}</strong>
        <span className="oi-muted"> across {list.length} {list.length === 1 ? "entry" : "entries"}</span>
      </p>
      {list.length > 0 && (
        <table className="oi-table oi-compact">
          <tbody>
            {list.slice(0, 8).map((e) => (
              <tr key={e.id}>
                <th scope="row">
                  {e.split ? `${e.items[0]?.name ?? "Split"} (your share)` : e.items.map((i) => i.name).slice(0, 3).join(", ") + (e.items.length > 3 ? "…" : "")}
                </th>
                <td className="oi-num">{money(entryTotalCents(e))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function CategoryTableView({ month }: { month: string }) {
  const entries = useOikos((s) => s.entries);
  const money = useMoney();
  const hasSample = entries.some((e) => e.sample && e.month === month);
  const rows = byCategory(entries, month, { includeSample: hasSample });
  const total = rows.reduce((s, r) => s + r.cents, 0);
  return (
    <section className="oi-card" aria-label="By category">
      <header className="oi-card-head">
        <h3>Where {monthLabel(month)} went</h3>
        <SampleTag show={hasSample} />
      </header>
      {rows.length === 0 ? (
        <p className="oi-note oi-muted">Nothing recorded this month yet.</p>
      ) : (
        <table className="oi-table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.category}>
                <th scope="row">{CATEGORY_LABEL[r.category]}</th>
                <td className="oi-num">{money(r.cents)}</td>
                <td className="oi-num oi-muted">{total ? Math.round((r.cents / total) * 100) : 0}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="oi-num">
                <strong data-total>{money(total)}</strong>
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}

export function CompareMonthsView({ monthA, monthB }: { monthA: string; monthB: string }) {
  const entries = useOikos((s) => s.entries);
  const money = useMoney();
  const hasSample = entries.some((e) => e.sample && (e.month === monthA || e.month === monthB));
  const { rows, totals } = compareMonths(entries, monthA, monthB, { includeSample: hasSample });
  const hasB = entries.some((e) => e.month === monthB && (hasSample || !e.sample));
  const delta = (c: number) => (c === 0 ? "same" : `${c > 0 ? "+" : "−"}${money(Math.abs(c))}`);
  return (
    <section className="oi-card" aria-label="Compare months">
      <header className="oi-card-head">
        <h3>
          {monthLabel(monthA)} vs {monthLabel(monthB)}
        </h3>
        <SampleTag show={hasSample} />
      </header>
      {!hasB ? (
        <p className="oi-note oi-muted">There is nothing recorded for {monthLabel(monthB)} yet, so there is nothing to compare.</p>
      ) : (
        <table className="oi-table">
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" className="oi-num">{monthLabel(monthA).split(" ")[0]}</th>
              <th scope="col" className="oi-num">{monthLabel(monthB).split(" ")[0]}</th>
              <th scope="col" className="oi-num">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.category}>
                <th scope="row">{CATEGORY_LABEL[r.category]}</th>
                <td className="oi-num">{money(r.aCents)}</td>
                <td className="oi-num">{money(r.bCents)}</td>
                <td className={`oi-num ${r.deltaCents > 0 ? "oi-upc" : r.deltaCents < 0 ? "oi-downc" : ""}`}>{delta(r.deltaCents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="oi-num">
                <strong data-total>{money(totals.aCents)}</strong>
              </td>
              <td className="oi-num">{money(totals.bCents)}</td>
              <td className={`oi-num ${totals.deltaCents > 0 ? "oi-upc" : totals.deltaCents < 0 ? "oi-downc" : ""}`}>{delta(totals.deltaCents)}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}

export function BudgetLineView({ month }: { month: string }) {
  const entries = useOikos((s) => s.entries);
  const settings = useOikos((s) => s.settings);
  const money = useMoney();
  const hasSample = entries.some((e) => e.sample && e.month === month);
  const line = budgetLine(entries, month, settings, { includeSample: hasSample });
  if (line.budgetCents === null) {
    return (
      <p className="oi-budget oi-muted">
        {money(line.spentCents)} spent in {monthLabel(month)}. <a href="#settings">Set a monthly budget</a> to see what is left.
      </p>
    );
  }
  const over = (line.leftCents ?? 0) < 0;
  return (
    <p className={`oi-budget ${over ? "oi-over" : ""}`}>
      Budget {money(line.budgetCents)} · spent {money(line.spentCents)} ·{" "}
      <strong>{over ? `${money(-(line.leftCents ?? 0))} over` : `${money(line.leftCents ?? 0)} left`}</strong>
    </p>
  );
}

/** The model's only free text. Digits are removed so it cannot state amounts. */
export function NoteView({ text }: { text: string }) {
  const clean = text.replace(/[$€£¥₹]?\s?\d[\d.,]*/g, "").replace(/\s{2,}/g, " ").trim();
  return clean ? <p className="oi-note">{clean}</p> : null;
}
