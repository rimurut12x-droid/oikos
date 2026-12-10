import { expect, test } from "vitest";
import { createDailyLimiter } from "@/lib/ratelimit";

test("per-key cap, global cap, and reset at UTC midnight", () => {
  let now = new Date("2026-12-10T23:59:00Z");
  const l = createDailyLimiter({ perKey: 2, global: 3, now: () => now });
  expect([l.take("a"), l.take("a"), l.take("a")]).toEqual([true, true, false]);
  expect(l.take("b")).toBe(true);
  expect(l.take("c")).toBe(false); // global cap of 3 reached
  now = new Date("2026-12-11T00:00:01Z");
  expect(l.take("a")).toBe(true);
});
