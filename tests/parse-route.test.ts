import { describe, expect, test } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { createParseHandler } from "@/lib/parse-handler";
import { createDailyLimiter } from "@/lib/ratelimit";

const reply = (obj: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(obj) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 10, text: 10, reasoning: 0 } },
      warnings: [],
    }),
  });

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://x/api/parse", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

const limiter = () => createDailyLimiter({ perKey: 20, global: 1000, now: () => new Date("2026-12-10T10:00:00Z") });

describe("parse handler", () => {
  test("returns validated items with verification flags", async () => {
    const handler = createParseHandler({
      model: reply({ kind: "purchases", items: [{ name: "Rice", qty: "5kg", amount: 7.5, category: "groceries" }, { name: "Milk", qty: null, amount: 2, category: "groceries" }], split: null, receiptTotal: null }),
      limiter: limiter(),
    });
    const res = await handler(post({ text: "rice 5kg 7.50, milk" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.result.kind).toBe("purchases");
    expect(body.items.map((i: { amountCents: number; needsCheck: boolean }) => [i.amountCents, i.needsCheck])).toEqual([[750, false], [200, true]]);
  });

  test("no text and no image is a 400", async () => {
    const res = await createParseHandler({ model: reply({}), limiter: limiter() })(post({}));
    expect(res.status).toBe(400);
  });

  test("oversized image is a 413", async () => {
    const big = "data:image/png;base64," + "A".repeat(6_000_000);
    const res = await createParseHandler({ model: reply({}), limiter: limiter() })(post({ imageDataUrl: big }));
    expect(res.status).toBe(413);
  });

  test("unsupported image type is a 400", async () => {
    const res = await createParseHandler({ model: reply({}), limiter: limiter() })(post({ imageDataUrl: "data:image/gif;base64,AAAA" }));
    expect(res.status).toBe(400);
  });

  test("daily cap returns 429 with the demo message", async () => {
    const l = createDailyLimiter({ perKey: 1, global: 1000, now: () => new Date("2026-12-10T10:00:00Z") });
    const h = createParseHandler({ model: reply({ kind: "question", items: [], split: null, receiptTotal: null }), limiter: l });
    expect((await h(post({ text: "hi" }, { "x-forwarded-for": "1.1.1.1" }))).status).toBe(200);
    const r = await h(post({ text: "hi" }, { "x-forwarded-for": "1.1.1.1" }));
    expect(r.status).toBe(429);
    expect((await r.json()).error).toBe("Demo limit reached for today");
  });
});

import { readJson } from "@/lib/parse-handler";
test("readJson accepts fenced JSON and rejects junk", () => {
  expect(readJson('```json\n{"kind":"question","items":[],"split":null,"receiptTotal":null}\n```')?.kind).toBe("question");
  expect(readJson("sorry, no")).toBeNull();
  expect(readJson('{"kind":"nope"}')).toBeNull();
});
