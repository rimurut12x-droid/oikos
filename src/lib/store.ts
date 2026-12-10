"use client";
/** The household record, kept only in this browser (localStorage key "oikos:v1"). */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { monthKey } from "./month";
import { makeSampleMonth } from "./sample";
import type { Entry, Item, Settings } from "./types";

export type NewEntry = {
  items: Item[];
  split: { totalCents: number; people: number; names: string[]; needsCheck?: boolean } | null;
  receiptTotalCents: number | null;
  source: "text" | "photo";
};

type State = {
  entries: Entry[];
  settings: Settings;
  addEntry: (e: NewEntry, now?: Date) => Entry;
  updateItem: (entryId: string, index: number, patch: Partial<Pick<Item, "name" | "qty" | "amountCents">>) => void;
  deleteEntry: (id: string) => void;
  undoLast: () => void;
  setSettings: (p: Partial<Settings>) => void;
  loadSample: (now?: Date) => void;
  clearSample: () => void;
  exportCsv: () => string;
};

const newId = () => `e_${Math.random().toString(36).slice(2, 10)}`;
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const useOikos = create<State>()(
  persist(
    (set, get) => ({
      entries: [],
      settings: { currency: "USD", budgetCents: null },

      addEntry: (e, now = new Date()) => {
        const split = e.split
          ? { ...e.split, shareCents: Math.round(e.split.totalCents / Math.max(e.split.people, 1)) }
          : null;
        const entry: Entry = {
          id: newId(),
          month: monthKey(now),
          createdAt: now.toISOString(),
          source: e.source,
          items: e.items,
          split,
          receiptTotalCents: e.receiptTotalCents,
          sample: false,
        };
        set((s) => ({ entries: [...s.entries, entry] }));
        return entry;
      },

      updateItem: (entryId, index, patch) =>
        set((s) => ({
          entries: s.entries.map((e) => {
            if (e.id !== entryId) return e;
            const items = e.items.map((it, i) =>
              i === index ? { ...it, ...patch, needsCheck: patch.amountCents !== undefined ? patch.amountCents === null : it.needsCheck } : it,
            );
            const split = e.split && patch.amountCents != null && e.items.length === 1
              ? { ...e.split, totalCents: patch.amountCents, shareCents: Math.round(patch.amountCents / e.split.people) }
              : e.split;
            return { ...e, items, split };
          }),
        })),

      deleteEntry: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),

      undoLast: () =>
        set((s) => {
          const real = s.entries.filter((e) => !e.sample);
          const newest = real.reduce<Entry | null>((a, e) => (!a || e.createdAt >= a.createdAt ? e : a), null);
          return newest ? { entries: s.entries.filter((e) => e.id !== newest.id) } : s;
        }),

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),

      loadSample: (now = new Date()) =>
        set((s) => ({ entries: [...s.entries.filter((e) => !e.sample), ...makeSampleMonth(now)] })),

      clearSample: () => set((s) => ({ entries: s.entries.filter((e) => !e.sample) })),

      exportCsv: () => {
        const rows = ["date_utc,month,item,qty,amount,category,sample"];
        for (const e of get().entries)
          for (const it of e.items)
            rows.push([e.createdAt, e.month, it.name, it.qty ?? "", it.amountCents === null ? "" : (it.amountCents / 100).toFixed(2), it.category, String(e.sample)].map(csvCell).join(","));
        return rows.join("\n") + "\n";
      },
    }),
    { name: "oikos:v1", storage: createJSONStorage(() => localStorage), partialize: (s) => ({ entries: s.entries, settings: s.settings }) },
  ),
);
