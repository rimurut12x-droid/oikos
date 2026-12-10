import { z } from "zod";

export const CATEGORIES = ["groceries", "household", "food-out", "transport", "bills", "health", "other"] as const;
export const CategorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof CategorySchema>;

export type Item = {
  name: string;
  qty: string | null;
  amountCents: number | null;
  category: Category;
  needsCheck: boolean;
};

export type Split = { totalCents: number; people: number; shareCents: number; names: string[]; needsCheck?: boolean };

export type Entry = {
  id: string;
  month: string;
  createdAt: string;
  source: "text" | "photo";
  items: Item[];
  split: Split | null;
  receiptTotalCents: number | null;
  sample: boolean;
};

export type Settings = { currency: string; budgetCents: number | null };
