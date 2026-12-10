/** The components the model may use. Props are ids and month keys only; never amounts. */
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";
import {
  BudgetLineView,
  CategoryTableView,
  CompareMonthsView,
  EntryTableView,
  MonthRecapView,
  NoteView,
  PriceNotesView,
  ReplyView,
  SplitView,
} from "@/components/views";
import { promptOptions as oikosPromptOptions } from "./prompt-options";

const month = z.string().describe('Month key "YYYY-MM" taken from CONTEXT.');
const entryId = z.string().describe("An entry id taken from CONTEXT.");

const EntryTable = defineComponent({
  name: "EntryTable",
  description: "Editable table of one recorded purchase entry with its total and any 'check this' rows. Use for new purchases.",
  props: z.object({ entryId }),
  component: ({ props }) => <EntryTableView entryId={props.entryId} />,
});

const SplitCard = defineComponent({
  name: "SplitView",
  description: "A shared bill: the whole bill, the user's share and everyone else's share. Use for split entries.",
  props: z.object({ entryId }),
  component: ({ props }) => <SplitView entryId={props.entryId} />,
});

const PriceNotes = defineComponent({
  name: "PriceNotes",
  description: "Lists items in an entry that cost more or less than the last time. Renders nothing when there are none.",
  props: z.object({ entryId }),
  component: ({ props }) => <PriceNotesView entryId={props.entryId} />,
});

const MonthRecap = defineComponent({
  name: "MonthRecap",
  description: "Total spent in a month so far and the latest entries. Use for 'this month', 'so far', 'how much have I spent'.",
  props: z.object({ month }),
  component: ({ props }) => <MonthRecapView month={props.month} />,
});

const CategoryTable = defineComponent({
  name: "CategoryTable",
  description: "Spending in a month grouped by category with shares. Use for 'by category', 'where did my money go'.",
  props: z.object({ month }),
  component: ({ props }) => <CategoryTableView month={props.month} />,
});

const CompareMonths = defineComponent({
  name: "CompareMonths",
  description: "Two months side by side by category with the change. monthA is the newer month.",
  props: z.object({ monthA: month, monthB: month }),
  component: ({ props }) => <CompareMonthsView monthA={props.monthA} monthB={props.monthB} />,
});

const BudgetLine = defineComponent({
  name: "BudgetLine",
  description: "One line: budget, spent and what is left (or over) for a month. Use alone for 'how much budget is left'.",
  props: z.object({ month }),
  component: ({ props }) => <BudgetLineView month={props.month} />,
});

const Note = defineComponent({
  name: "Note",
  description: "One short sentence of context. Never contains numbers or amounts.",
  props: z.object({ text: z.string() }),
  component: ({ props }) => <NoteView text={props.text} />,
});

const Reply = defineComponent({
  name: "Reply",
  description: "Root container for an answer.",
  props: z.object({
    children: z.array(z.union([EntryTable.ref, SplitCard.ref, PriceNotes.ref, MonthRecap.ref, CategoryTable.ref, CompareMonths.ref, BudgetLine.ref, Note.ref])),
  }),
  component: ({ props, renderNode }) => <ReplyView>{renderNode(props.children)}</ReplyView>,
});

export const library = createLibrary({
  id: "oikos",
  root: "Reply",
  components: [Reply, EntryTable, SplitCard, PriceNotes, MonthRecap, CategoryTable, CompareMonths, BudgetLine, Note],
});

export const promptOptions = oikosPromptOptions;
