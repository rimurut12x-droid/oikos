/** Gateway refusals carry a message meant for the user; pass it through unchanged. */
export function gatewayError(err: unknown): { status: number; message: string } {
  const outer = err as { lastError?: unknown; errors?: unknown[] };
  // A RetryError wraps the real API error; unwrap it so the Gateway's message reaches the user.
  const inner = outer?.lastError ?? outer?.errors?.at(-1);
  const e = (inner ?? err) as { statusCode?: number; responseBody?: string; message?: string };
  let message = e?.message ?? "The model could not answer";
  try {
    const parsed = e?.responseBody ? JSON.parse(e.responseBody) : null;
    if (parsed?.error?.message) message = parsed.error.message;
  } catch {}
  return { status: e?.statusCode && e.statusCode >= 400 ? e.statusCode : 502, message };
}
