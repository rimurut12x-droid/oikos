import { z } from "zod";
import { CategorySchema } from "./types";

/** What the parse model must return. Amounts are plain numbers in the user's currency. */
export const ParseResultSchema = z.object({
  kind: z.enum(["purchases", "split", "question"]),
  items: z.array(
    z.object({
      name: z.string().min(1),
      qty: z.string().nullable(),
      amount: z.number().nonnegative().nullable(),
      category: CategorySchema,
    }),
  ),
  split: z
    .object({
      total: z.number().nonnegative(),
      people: z.number().int().min(2),
      names: z.array(z.string()),
    })
    .nullable(),
  receiptTotal: z.number().nonnegative().nullable(),
});

export type ParseResult = z.infer<typeof ParseResultSchema>;
