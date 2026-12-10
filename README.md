# Oikos

**Economy starts at home.** *Oikos* is Greek for household; *oikonomia*, running a household, is where the word "economy" comes from.

Write what you bought the way you would text a friend, or snap the receipt. Oikos answers with the right interface instead of a paragraph: an editable table, a bill split, the month so far, a comparison with last month, or one line telling you what is left of your budget.

Built for [Burn The Chat](https://www.burnthechat.com), the OpenUI buildathon, Application track.

- **Live:** https://oikos-phi-beryl.vercel.app
- **Demo video:** https://youtu.be/djtaEm0peuo

## Why an interface beats a chat answer here

Money questions are answered by numbers you can scan, edit and trust. A chat reply that says "you spent about $74 this month, mostly on groceries" is hard to check and easy to get wrong. Oikos shows the table, lets you fix a row, and recomputes everything.

## How it works

```
your text or receipt photo
        │
        ▼
 /api/parse ── OpenUI Gateway (free Gemini model) ──► items, split, receipt total (JSON)
        │        code checks every amount appears in what you wrote; if not: "check this"
        ▼
 browser store (localStorage) ── your month, only on this device
        │
        ▼
 /api/view ── OpenUI Gateway ──► OpenUI Lang that only picks components by id
        │
        ▼
 OpenUI Renderer + the Oikos component library ── components read the numbers from your store
```

**The model never writes a number you see.** The view model receives ids and month keys, never amounts, and its only free-text component strips digits. Every total, share, comparison and budget line is computed by plain code (`src/lib/ledger.ts`). Parsed amounts that do not appear in your text are flagged *check this* and left out of totals until you confirm them.

### What the model can choose

| Component | When |
|---|---|
| `EntryTable(entryId)` | new purchases; editable, with a *check this* badge and a receipt-total mismatch note |
| `SplitView(entryId)` | a shared bill; only your share counts toward the month |
| `PriceNotes(entryId)` | items that cost more or less than last time |
| `MonthRecap(month)` | "how much this month?" |
| `CategoryTable(month)` | "where did my money go?" |
| `CompareMonths(a, b)` | "compare with last month" |
| `BudgetLine(month)` | "how much budget is left?" |
| `Note(text)` | one short sentence, never numbers |

## Privacy

Your records stay in your browser. Only the text or photo you send is read by the model to understand it. There are no accounts. Export a CSV any time from Settings.

## Try it without your own data

On an empty screen, **Try with a sample month** loads two labelled sample months (clear them in Settings), and **Try a sample receipt** attaches a made-up receipt photo.

## Run locally

Node 22+.

```bash
npm install
npx @openuidev/cli@latest generate-api-key   # signs you in and writes THESYS_API_KEY to .env
npm run dev                                   # http://localhost:3000
npm test                                      # unit tests (no network)
```

`LIVE=1 npx vitest run tests/live.test.ts` runs three checks against the real Gateway (uses your quota).

Optional env: `OIKOS_MODEL` (default `google/gemini-4-hydrogen-free`), `OIKOS_DAILY_CAP` (default 1500 model calls per day across all visitors; each visitor gets 20).

## Deploy

```bash
npx @openuidev/cli@latest deploy -- --prod
```

Deploys to Vercel and passes `THESYS_API_KEY` from `.env`.

## Stack

Next.js, `@openuidev/react-lang` and `@openuidev/lang-core`, OpenUI Gateway through the Vercel AI SDK, zod, zustand, vitest.

## License

MIT © 2026 0xmaxzz
