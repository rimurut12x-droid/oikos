# Oikos — design

*"Economy starts at home."* (Oikos is Greek for household, the root of *oikonomia*, managing a household. That is where "economy" comes from.)

Entry for **Burn The Chat** (OpenUI buildathon by Thesys), **Application** track. Submissions close **2026-12-20 23:59 PT (2026-12-21 07:59 UTC)**. Voting closes Dec 21, winners Dec 22.

## Why

The owner does monthly household shopping and wants two answers: *is this still within the budget I set?* and *how much have I spent this month?* Today he writes items down loosely ("rice 75k, oil 38k, soap 22k…") or keeps receipts, then has to build a table by hand. Chatbots answer with paragraphs or static markdown tables he can't edit or keep.

Oikos turns messy spending notes into the right live interface, and remembers the month.

Why this fits OpenUI and the judges: Application judging is usefulness, interface fit and polish. Money questions are answered by tables, totals and one-line verdicts, not prose. A plain "text → table" demo is what the OpenUI playground already does, so Oikos has to do three things the playground can't (goals 2–4).

## Goals

1. **Write it messy, get a table.** The user types (or pastes) purchases in free text. Oikos answers with an editable table: item, quantity, price, subtotal, and a total. Editing a cell recomputes totals.
2. **Monthly memory.** Every confirmed entry is added to the current month's record. "How much did I spend this month?" answers from everything recorded, with one line on the remaining budget ("Budget 1,500.00 · spent 1,165.00 · 335.00 left").
3. **The AI picks the view for the sentence.** Examples that must work:
   - a list of purchases → shopping table + total
   - "split dinner 360 three ways" / named people → a per-person split
   - "compare with last month" → a month-vs-month comparison table
   - "how much budget is left?" → a single answer line, no table
   - "group by category" → table grouped by category (groceries, cleaning, fuel, bills…)
4. **Receipt photo → table (the wow moment).** A photo of a shopping receipt becomes the same table in seconds, with notes like "soap costs more than last month" when the item was bought before.
5. **Budget.** One monthly budget number, set by the user. Shown only as the one-line remainder in answers. No gauges or progress bars (owner's call).

## Non-goals

- No bank or e-wallet connections, no accounts, no sign-in.
- No per-category budgets (one monthly number only).
- No investment, crypto or income tracking.
- No gauges, meters or progress bars.

## Anti-goals (failure even if it works)

- Looks like the OpenUI playground or a starter template with a new name.
- Invents numbers. Every amount must come from what the user wrote or what is on the receipt; if the AI can't read an amount, it marks the row as "check this" instead of guessing.
- Sends a user's spending data anywhere except the model call needed to answer.
- Any API key in the browser or in the repo.

## Constraints

- **Deadline:** live app, public repo, ~1-minute demo video, and the submission done before 2026-12-21 07:59 UTC. The owner works one project per day; target is one build day plus polish.
- **OpenUI does real work** (contest rule): the model answers in OpenUI Lang and the UI is rendered by an OpenUI renderer. Start from the official scaffold `npx @openuidev/cli@latest create`; React packages `@openuidev/react-lang` and `@openuidev/react-ui`.
- **No upfront money** (owner rule): use OpenUI's free plan (3,000 API calls/month, some models at no token cost) or another free tier. Hosting must be free.
- **Keys stay server-side.** The browser never sees a model key; calls go through the app's own server route.
- **Storage:** the month record lives in the user's own browser (localStorage or IndexedDB), so there are no accounts and no shared database. Optional export (CSV) so the data is not trapped.
- **Public artifacts are English only** (owner rule): app UI, README, repo, video and posts. Dates/times in UTC where shown. No hints of the owner's location. Currency is user-selectable with a neutral default; demo data uses neutral items and amounts.
- **Receipt photos need a vision-capable model.** Not yet known whether OpenUI's free models accept images. Check this first. If not, use another free or very cheap vision model for the extraction step only, or fall back to "paste the receipt text".
- **Submission package:** project name, one line on what it does, track (Application), repo link, ~1-minute demo (YouTube/Loom), and a post on X tagging @openuidev. The owner submits and posts.

## Decisions made in conversation

- The idea, its purpose (budget check + monthly total), and the three strengtheners (monthly memory, view chosen by the sentence, receipt photo) — the owner's picks.
- No indicator or gauge; budget is a single line.
- Name **Oikos** and the tagline.
- Track: Application.
- **Splits count only the user's share** toward the month. "Split dinner 360 three ways" records 120 to the month total and the budget line; the split view still shows the full bill and each person's share.

## Calls made after the builder check (Claude's calls, not discussed with the owner)

- **Saving and editing.** A recorded entry is saved automatically when the AI's table appears, with an "Undo" right there. Editing a cell in any table changes the stored entry and every total. Entries can be deleted. "Edits recompute totals" covers both the visible table and the month record.
- **First visit / judges.** An empty app shows a clearly labelled **"Try with a sample month"** button that loads made-up example history (marked "sample" everywhere it appears, and clearable in one click). It is never mixed into the user's own data. Without it, "compare with last month" says there is no previous month yet.
- **Vision model money.** No new deposits. Order: a free vision model first; if none works, a key from the owner's existing OpenRouter balance (already paid, so no new money); last fallback is "paste the receipt text".
- **Quota protection.** Server-side cap per visitor (e.g. 20 model calls per day) plus an overall daily cap, with a plain "Demo limit reached for today" message. Keeps the free quota alive through voting.

## Builder's calls (left open)

- Visual design. Must look made, not templated, and work well on a phone first.
- The component set the model may use (table, split, comparison, answer line, etc.) and the system prompt wording.
- Exact storage shape and month boundary handling (calendar month in the user's local time is fine; show UTC only where a timestamp is displayed).
- Hosting choice among free options.
- Test scope. At minimum: total and split arithmetic, month rollover, the "never invent an amount" rule on unreadable input, and that edits recompute totals.

## What the owner does by hand

Create any accounts the chosen free model/host needs (and keep keys out of chat), record or approve the demo video, submit on burnthechat.com, and post on X tagging @openuidev.
