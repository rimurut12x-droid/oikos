import { describe, expect, test, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen, cleanup } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { MockLanguageModelV4 } from "ai/test";
import { amountAppears } from "@/lib/verify";
import { createParseHandler } from "@/lib/parse-handler";
import { createDailyLimiter } from "@/lib/ratelimit";
import { gatewayError } from "@/lib/gateway-error";
import { programFits } from "@/lib/client-context";
import { parseAmountInput } from "@/lib/money";
import { library } from "@/lib/oikos-library";
import { useOikos } from "@/lib/store";
import type { ViewContext } from "@/lib/view-context";

const reply = (obj: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(obj) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
      warnings: [],
    }),
  });
const post = (b: unknown) => new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const limiter = () => createDailyLimiter({ perKey: 99, global: 99 });

describe("1. no location hints in public code", () => {
  test("amount suffixes are only the international k and m", () => {
    expect(readFileSync("src/lib/verify.ts", "utf8")).toMatch(/const MULT: Record<string, number> = \{ k: 1e3, m: 1e6 \};/);
  });
  test("k still means thousands", () => expect(amountAppears("rice 75k", 75000)).toBe(true));
});

describe("2. split numbers are checked", () => {
  test("a split total not in the text is flagged", async () => {
    const h = createParseHandler({
      model: reply({ kind: "split", items: [{ name: "Dinner", qty: null, amount: 63, category: "food-out" }], split: { total: 63, people: 4, names: [] }, receiptTotal: null }),
      limiter: limiter(),
    });
    const b = await (await h(post({ text: "split dinner 36 three ways" }))).json();
    expect(b.splitNeedsCheck).toBe(true);
  });
  test("a split that matches the text is not flagged", async () => {
    const h = createParseHandler({
      model: reply({ kind: "split", items: [{ name: "Dinner", qty: null, amount: 36, category: "food-out" }], split: { total: 36, people: 3, names: [] }, receiptTotal: null }),
      limiter: limiter(),
    });
    const b = await (await h(post({ text: "split dinner 36 three ways" }))).json();
    expect(b.splitNeedsCheck).toBe(false);
  });
});

describe("3. gateway refusals pass through after SDK retries", () => {
  test("unwraps a RetryError's last error", () => {
    const err = { name: "AI_RetryError", message: "Failed after 3 attempts. Last error: x", lastError: { statusCode: 429, responseBody: JSON.stringify({ error: { message: "Free model limit reached; resets 00:00 UTC", type: "promotion_blocked" } }) } };
    expect(gatewayError(err)).toEqual({ status: 429, message: "Free model limit reached; resets 00:00 UTC" });
  });
  test("both routes disable SDK retries", () => {
    expect(readFileSync("src/lib/parse-handler.ts", "utf8")).toMatch(/maxRetries:\s*0/);
    expect(readFileSync("src/app/api/view/route.ts", "utf8")).toMatch(/maxRetries:\s*0/);
  });
});

describe("4. model programs must use real ids and months", () => {
  const ctx: ViewContext = {
    currentMonth: "2026-12", previousMonth: "2026-11", months: ["2026-12", "2026-11"],
    newEntry: { id: "e_new", kind: "purchases" },
    recentEntries: [{ id: "e_new", month: "2026-12", kind: "purchases", sample: false }, { id: "e_split", month: "2026-12", kind: "split", sample: false }],
    hasBudget: false,
  };
  test("accepts known ids and months", () => {
    expect(programFits('root = Reply([t, b])\nt = EntryTable("e_new")\nb = BudgetLine("2026-12")', ctx)).toBe(true);
    expect(programFits('root = Reply([c])\nc = CompareMonths("2026-12", "2026-11")', ctx)).toBe(true);
  });
  test("rejects invented ids, bad months and SplitView on a non-split", () => {
    expect(programFits('root = Reply([t])\nt = EntryTable("nope")', ctx)).toBe(false);
    expect(programFits('root = Reply([m])\nm = MonthRecap("December")', ctx)).toBe(false);
    expect(programFits('root = Reply([s])\ns = SplitView("e_new")', ctx)).toBe(false);
  });
});

describe("5. typed amounts", () => {
  test("separators", () => {
    expect(parseAmountInput("1,234.50")).toBe(123450);
    expect(parseAmountInput("1.234,50")).toBe(123450);
    expect(parseAmountInput("1,500")).toBe(150000);
    expect(parseAmountInput("2,5")).toBe(250);
    expect(parseAmountInput("7.50")).toBe(750);
    expect(parseAmountInput("")).toBeNull();
    expect(parseAmountInput("abc")).toBeUndefined();
  });
});

describe("6. caps", () => {
  test("default global cap is conservative", () => {
    expect(readFileSync("src/lib/ratelimit.ts", "utf8")).toMatch(/OIKOS_DAILY_CAP \?\? 500/);
  });
});

describe("split view lists everyone", () => {
  beforeEach(() => {
    cleanup();
    useOikos.setState({
      settings: { currency: "USD", budgetCents: null },
      entries: [{ id: "s1", month: "2026-12", createdAt: "2026-12-01T00:00:00.000Z", source: "text", sample: false, receiptTotalCents: null,
        items: [{ name: "Dinner", qty: null, amountCents: 3600, category: "food-out", needsCheck: false }],
        split: { totalCents: 3600, people: 3, shareCents: 1200, names: ["Ana"], needsCheck: true } }],
    });
  });
  test("pads missing names and shows the check note", () => {
    render(<Renderer response={'root = Reply([s])\ns = SplitView("s1")'} library={library} isStreaming={false} />);
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Person 3")).toBeTruthy();
    expect(screen.getByText(/check the bill and the number of people/i)).toBeTruthy();
  });
});

describe("photo size limit fits Vercel's body limit", () => {
  test("a 4.4 MB data URL is refused with a clear message", async () => {
    const big = "data:image/png;base64," + "A".repeat(4_400_000);
    const r = await createParseHandler({ model: reply({}), limiter: limiter() })(post({ imageDataUrl: big }));
    expect(r.status).toBe(413);
  });
});
