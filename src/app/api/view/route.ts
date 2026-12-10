import { streamText } from "ai";
import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";
import spec from "@/generated/spec.json";
import { gatewayModel, gatewayError } from "@/lib/gateway";
import { promptOptions } from "@/lib/prompt-options";
import { LIMIT_MESSAGE, clientKey, sharedLimiter } from "@/lib/ratelimit";
import { ViewContextSchema } from "@/lib/view-context";

export const runtime = "nodejs";
export const maxDuration = 60;

const { promptOptions: _specOptions, ...library } = spec as unknown as LibrarySpec & { promptOptions?: unknown };
const system = generateSystemPrompt({ cloud: true, library: library as LibrarySpec, promptOptions });

export async function POST(req: Request) {
  let body: { message?: unknown; context?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.slice(0, 2000) : "";
  const ctx = ViewContextSchema.safeParse(body.context);
  if (!ctx.success) return Response.json({ error: "Bad context" }, { status: 400 });
  if (!sharedLimiter().take(clientKey(req))) return Response.json({ error: LIMIT_MESSAGE }, { status: 429 });

  try {
    const result = streamText({
      model: gatewayModel(),
      system,
      messages: [{ role: "user", content: `CONTEXT: ${JSON.stringify(ctx.data)}\nUSER: ${message || "(receipt photo)"}` }],
      temperature: 0.2,
      maxRetries: 0,
      abortSignal: req.signal,
    });
    return result.toTextStreamResponse();
  } catch (err) {
    const { status, message: msg } = gatewayError(err);
    return Response.json({ error: msg }, { status });
  }
}
