import { gatewayModel } from "@/lib/gateway";
import { createParseHandler } from "@/lib/parse-handler";
import { sharedLimiter } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  return createParseHandler({ model: gatewayModel(), limiter: sharedLimiter() })(req);
}
