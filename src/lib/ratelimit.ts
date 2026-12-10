/** Daily call caps that reset at UTC midnight. Best effort: counts live in this server instance. */
export const LIMIT_MESSAGE = "Demo limit reached for today";

export function createDailyLimiter({ perKey, global, now = () => new Date() }: { perKey: number; global: number; now?: () => Date }) {
  let day = "";
  let total = 0;
  const counts = new Map<string, number>();
  return {
    take(key: string): boolean {
      const today = now().toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        total = 0;
        counts.clear();
      }
      const used = counts.get(key) ?? 0;
      if (used >= perKey || total >= global) return false;
      counts.set(key, used + 1);
      total += 1;
      return true;
    },
  };
}

/** The proxy appends the real client address last; earlier hops are client-controlled. */
export function clientKey(req: Request): string {
  const hops = (req.headers.get("x-forwarded-for") ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  return hops.at(-1) ?? "local";
}

const g = globalThis as unknown as { __oikosLimiter?: ReturnType<typeof createDailyLimiter> };
/** One shared limiter for both routes in this process. */
export function sharedLimiter() {
  g.__oikosLimiter ??= createDailyLimiter({ perKey: 20, global: Number(process.env.OIKOS_DAILY_CAP ?? 500) });
  return g.__oikosLimiter;
}
