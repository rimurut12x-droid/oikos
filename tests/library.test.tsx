import { beforeEach, describe, expect, test } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { library } from "@/lib/oikos-library";
import { useOikos } from "@/lib/store";
import type { Entry } from "@/lib/types";

const e1: Entry = {
  id: "e1", month: "2026-12", createdAt: "2026-12-05T10:00:00.000Z", source: "text", split: null, receiptTotalCents: null, sample: false,
  items: [
    { name: "Rice", qty: "5kg", amountCents: 750, category: "groceries", needsCheck: false },
    { name: "Milk", qty: null, amountCents: null, category: "groceries", needsCheck: true },
  ],
};

beforeEach(() => {
  cleanup();
  useOikos.setState({ entries: [e1], settings: { currency: "USD", budgetCents: null } });
});

const show = (program: string) => render(<Renderer response={program} library={library} isStreaming={false} />);

describe("Oikos library", () => {
  test("EntryTable shows stored items, the total and a check badge", () => {
    show('root = Reply([t])\nt = EntryTable("e1")');
    expect(screen.getByText("Rice")).toBeTruthy();
    expect(screen.getByText("$7.50", { selector: "[data-total]" })).toBeTruthy();
    expect(screen.getByText(/check this/i)).toBeTruthy();
  });

  test("an unknown id renders a fallback, not a blank", () => {
    show('root = Reply([t])\nt = EntryTable("nope")');
    expect(screen.getByText(/no longer here/i)).toBeTruthy();
  });

  test("BudgetLine without a budget asks for one", () => {
    show('root = Reply([b])\nb = BudgetLine("2026-12")');
    expect(screen.getByText(/set a monthly budget/i)).toBeTruthy();
  });

  test("MonthRecap shows the month total", () => {
    show('root = Reply([m])\nm = MonthRecap("2026-12")');
    expect(screen.getByText("$7.50", { selector: "[data-total]" })).toBeTruthy();
  });

  test("Note strips digits so the model cannot show numbers", () => {
    show('root = Reply([n])\nn = Note("You spent 400 dollars")');
    expect(screen.queryByText(/400/)).toBeNull();
  });
});
