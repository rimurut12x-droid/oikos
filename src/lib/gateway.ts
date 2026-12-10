import "server-only";
import { createOpenAI } from "@ai-sdk/openai";

/** Free model verified to read receipt photos through OpenUI Gateway. */
export const MODEL_ID = process.env.OIKOS_MODEL ?? "google/gemini-4-hydrogen-free";

export function gatewayModel() {
  const apiKey = process.env.THESYS_API_KEY;
  if (!apiKey) throw new Error("Missing THESYS_API_KEY");
  return createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey }).chat(MODEL_ID);
}

export { gatewayError } from "./gateway-error";
