/** Build the id-only context the view model sees. No amounts leave the browser here. */
import { monthKey, previousMonth } from "./month";
import type { Entry, Settings } from "./types";
import type { ViewContext } from "./view-context";

export function buildViewContext(entries: Entry[], settings: Settings, newEntry: Entry | null, now = new Date()): ViewContext {
  const currentMonth = monthKey(now);
  const months = [...new Set([currentMonth, ...entries.map((e) => e.month)])].sort((a, b) => a.localeCompare(b)).reverse().slice(0, 36);
  const recent = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
  return {
    currentMonth,
    previousMonth: previousMonth(currentMonth),
    months,
    newEntry: newEntry ? { id: newEntry.id, kind: newEntry.split ? "split" : "purchases" } : null,
    recentEntries: recent.map((e) => ({ id: e.id, month: e.month, kind: e.split ? "split" : "purchases", sample: e.sample })),
    hasBudget: settings.budgetCents !== null,
  };
}

/** Programs Oikos can show without the model, as fallbacks and on first load. */
export function localProgram(ctx: ViewContext): string {
  if (ctx.newEntry) {
    const view = ctx.newEntry.kind === "split" ? `SplitView("${ctx.newEntry.id}")` : `EntryTable("${ctx.newEntry.id}")`;
    return `root = Reply([v, b])\nv = ${view}\nb = BudgetLine("${ctx.currentMonth}")`;
  }
  return `root = Reply([m, b])\nm = MonthRecap("${ctx.currentMonth}")\nb = BudgetLine("${ctx.currentMonth}")`;
}

/** Downscale a photo in the browser so uploads stay small (max side 1600 px, JPEG). */
export async function photoToDataUrl(file: File, maxSide = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

const ID_CALL = /\b(EntryTable|SplitView|PriceNotes)\(\s*["']([^"']*)["']\s*\)/g;
const MONTH_CALL = /\b(MonthRecap|CategoryTable|BudgetLine)\(\s*["']([^"']*)["']\s*\)/g;
const COMPARE_CALL = /\bCompareMonths\(\s*["']([^"']*)["']\s*,?\s*["']([^"']*)["']\s*\)/g;

/** True only when every id and month the model used exists in the context it was given. */
export function programFits(program: string, ctx: ViewContext): boolean {
  const kinds = new Map(ctx.recentEntries.map((e) => [e.id, e.kind] as const));
  if (ctx.newEntry) kinds.set(ctx.newEntry.id, ctx.newEntry.kind);
  const months = new Set(ctx.months);
  for (const [, comp, id] of program.matchAll(ID_CALL)) {
    const kind = kinds.get(id);
    if (!kind) return false;
    if (comp === "SplitView" && kind !== "split") return false;
  }
  for (const [, , m] of program.matchAll(MONTH_CALL)) if (!months.has(m)) return false;
  for (const [, a, b] of program.matchAll(COMPARE_CALL)) if (!months.has(a) || !/^\d{4}-\d{2}$/.test(b)) return false;
  return true;
}
