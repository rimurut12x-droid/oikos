/** Text or a receipt photo in, validated entries out. */
import { generateText, type LanguageModel } from "ai";
import { ParseResultSchema, type ParseResult } from "./parse-schema";
import { amountAppears, markUnverified, receiptMismatch } from "./verify";
import { toCents } from "./money";
import { LIMIT_MESSAGE, clientKey, type createDailyLimiter } from "./ratelimit";

const MAX_IMAGE_CHARS = 4_300_000; // under Vercel's 4.5 MB request body limit
const IMAGE_TYPES = /^data:image\/(png|jpeg|webp);base64,/;

const SYSTEM = `You read household spending notes and shopping receipts.
Return JSON matching the schema.
- kind "purchases": things bought. One item per line item. amount is that line's total in the user's currency as a plain number; use null if no amount is given for it. Never guess an amount.
- kind "split": a shared bill split between people ("split dinner 36 three ways", "pizza 48 shared by four"). Put the bill as one item and fill split.total, split.people (including the user) and split.names if named.
- kind "question": the user asks about their spending and bought nothing new. items is [].
- Amounts like "75k" mean 75000.
- category: groceries, household (cleaning, toiletries), food-out (restaurants, takeaway), transport, bills, health, other.
- receiptTotal: the printed TOTAL on a receipt photo, else null.
Reply with the JSON object only, no prose. Shape:
{"kind":"purchases","items":[{"name":"Rice","qty":"5kg","amount":7.5,"category":"groceries"}],"split":null,"receiptTotal":null}`;

/** Pull the first JSON object out of a reply (models sometimes wrap it in a code fence) and validate it. */
export function readJson(text: string): ParseResult | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = ParseResultSchema.safeParse(JSON.parse(text.slice(start, end + 1)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function createParseHandler({ model, limiter }: { model: LanguageModel; limiter: ReturnType<typeof createDailyLimiter> }) {
  return async function POST(req: Request): Promise<Response> {
    let body: { text?: unknown; imageDataUrl?: unknown };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Body must be JSON" }, { status: 400 });
    }
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 4000) : "";
    const image = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!text && !image) return Response.json({ error: "Write something or add a receipt photo" }, { status: 400 });
    if (image && image.length > MAX_IMAGE_CHARS) return Response.json({ error: "Photo is too large (max about 3 MB)" }, { status: 413 });
    if (image && !IMAGE_TYPES.test(image)) return Response.json({ error: "Use a PNG, JPEG or WebP photo" }, { status: 400 });
    if (!limiter.take(clientKey(req))) return Response.json({ error: LIMIT_MESSAGE }, { status: 429 });

    const content: Array<{ type: "text"; text: string } | { type: "image"; image: string }> = [
      { type: "text", text: text || "Read this receipt." },
    ];
    if (image) content.push({ type: "image", image });

    let result: ParseResult | null = null;
    for (let attempt = 0; attempt < 2 && !result; attempt++) {
      let text_: string;
      try {
        ({ text: text_ } = await generateText({ model, system: SYSTEM, messages: [{ role: "user", content }], temperature: 0, maxRetries: 0 }));
      } catch (err) {
        const { gatewayError } = await import("./gateway-error");
        const { status, message } = gatewayError(err);
        return Response.json({ error: message }, { status });
      }
      result = readJson(text_);
    }
    if (!result) return Response.json({ error: "Could not read that. Try listing items with prices, one per line." }, { status: 422 });

    const source = image ? "photo" : "text";
    const items = markUnverified(result, text, source);
    const receiptTotalCents = result.receiptTotal === null ? null : toCents(result.receiptTotal);
    // The split total and head count drive the month total, so they get the same check as item amounts.
    const splitNeedsCheck =
      result.kind === "split" && result.split !== null
        ? (source === "text" && !amountAppears(text, result.split.total)) ||
          (result.items[0]?.amount != null && Math.abs(result.items[0].amount - result.split.total) > 0.005)
        : false;
    return Response.json({ result, items, source, receiptTotalCents, mismatch: receiptMismatch(items, receiptTotalCents), splitNeedsCheck });
  };
}
