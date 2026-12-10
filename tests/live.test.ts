// Live checks against OpenUI Gateway. Run with: LIVE=1 npx vitest run tests/live.test.ts
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createOpenAI } from "@ai-sdk/openai";
import { createParseHandler } from "@/lib/parse-handler";
import { createDailyLimiter } from "@/lib/ratelimit";

const live = !!process.env.LIVE;
const key = live ? /^THESYS_API_KEY=(.*)$/m.exec(readFileSync(".env", "utf8"))![1].trim().replace(/^"|"$/g, "") : "";
const model = () => createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: key }).chat("google/gemini-4-hydrogen-free");
const handler = () => createParseHandler({ model: model(), limiter: createDailyLimiter({ perKey: 99, global: 99 }) });
const post = (b: unknown) => new Request("http://x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

test.skipIf(!live)("text purchases", async () => {
  const r = await handler()(post({ text: "rice 7.50, cooking oil 3.80, dish soap 2.20, milk" }));
  const b = await r.json();
  console.log(JSON.stringify(b));
  expect(r.status).toBe(200);
  expect(b.items.length).toBe(4);
}, 60000);

test.skipIf(!live)("split", async () => {
  const b = await (await handler()(post({ text: "split dinner 36 three ways with Ana and Ben" }))).json();
  console.log(JSON.stringify(b));
  expect(b.result.kind).toBe("split");
}, 60000);

test.skipIf(!live)("receipt photo", async () => {
  const img = "data:image/png;base64," + readFileSync("/tmp/oikos-test/receipt.svg.png").toString("base64");
  const b = await (await handler()(post({ imageDataUrl: img }))).json();
  console.log(JSON.stringify(b));
  expect(b.receiptTotalCents).toBe(1958);
}, 60000);
