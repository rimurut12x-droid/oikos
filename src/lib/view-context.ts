import { z } from "zod";

/** What the browser tells the view model: ids and shapes only, never amounts. */
export const ViewContextSchema = z.object({
  currentMonth: z.string().regex(/^\d{4}-\d{2}$/),
  previousMonth: z.string().regex(/^\d{4}-\d{2}$/),
  months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).max(36),
  newEntry: z.object({ id: z.string().max(64), kind: z.enum(["purchases", "split"]) }).nullable(),
  recentEntries: z.array(z.object({ id: z.string().max(64), month: z.string(), kind: z.enum(["purchases", "split"]), sample: z.boolean() })).max(30),
  hasBudget: z.boolean(),
});
export type ViewContext = z.infer<typeof ViewContextSchema>;
