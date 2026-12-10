"use client";

import { useEffect, useRef, useState } from "react";
import { Renderer, createParser } from "@openuidev/react-lang";
import { library } from "@/lib/oikos-library";
import { useOikos } from "@/lib/store";
import { parseAmountInput, toCents } from "@/lib/money";
import { buildViewContext, localProgram, photoToDataUrl, programFits } from "@/lib/client-context";
import type { Entry, Item } from "@/lib/types";

type Turn = {
  id: string;
  text: string;
  photo: string | null;
  program: string;
  streaming: boolean;
  error: string | null;
};

const EXAMPLES = ["rice 7.50, cooking oil 3.80, dish soap 2.20, milk", "split dinner 36 three ways with Ana and Ben", "how much have I spent this month?", "compare with last month"];
const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "CHF", "CNY", "INR", "BRL", "MXN", "ZAR", "NGN", "KRW", "SGD", "IDR", "PHP", "TRY", "SEK", "PLN"];

const parser = createParser(library.toJSONSchema(), "Reply");
const usable = (program: string, ctx: Parameters<typeof programFits>[1]) => {
  if (!program.trim()) return false;
  const r = parser.parse(program);
  return !!r.root && r.meta.errors.length === 0 && programFits(program, ctx);
};

async function readError(res: Response): Promise<string> {
  try {
    return (await res.json()).error ?? `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export default function Home() {
  const entries = useOikos((s) => s.entries);
  const settings = useOikos((s) => s.settings);
  const [hydrated, setHydrated] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHydrated(true);
    // Returning visitor: show where the month stands without a model call.
    const s = useOikos.getState();
    if (s.entries.length > 0) {
      const ctx = buildViewContext(s.entries, s.settings, null);
      setTurns([{ id: "welcome", text: "", photo: null, program: localProgram(ctx), streaming: false, error: null }]);
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  const patch = (id: string, p: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));

  async function send(message: string, image: string | null) {
    if (busy || (!message.trim() && !image)) return;
    const id = `t_${Date.now()}`;
    setTurns((ts) => [...ts, { id, text: message.trim(), photo: image, program: "", streaming: true, error: null }]);
    setText("");
    setPhoto(null);
    setBusy(true);
    try {
      const parseRes = await fetch("/api/parse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: message, imageDataUrl: image ?? undefined }),
      });
      if (!parseRes.ok) return patch(id, { error: await readError(parseRes), streaming: false });
      const parsed: {
        result: { kind: "purchases" | "split" | "question"; split: { total: number; people: number; names: string[] } | null };
        items: Item[];
        source: "text" | "photo";
        receiptTotalCents: number | null;
        splitNeedsCheck: boolean;
      } = await parseRes.json();

      let newEntry: Entry | null = null;
      if (parsed.result.kind !== "question" && parsed.items.length > 0) {
        const split =
          parsed.result.kind === "split" && parsed.result.split
            ? {
                totalCents: toCents(parsed.result.split.total),
                people: parsed.result.split.people,
                names: parsed.result.split.names,
                needsCheck: parsed.splitNeedsCheck,
              }
            : null;
        newEntry = useOikos.getState().addEntry({ items: parsed.items, split, receiptTotalCents: parsed.receiptTotalCents, source: parsed.source });
      }

      const state = useOikos.getState();
      const ctx = buildViewContext(state.entries, state.settings, newEntry);
      // Show the recorded entry right away; the model's chosen view replaces it when ready.
      const fallback = localProgram(ctx);
      if (newEntry) patch(id, { program: fallback });
      const viewRes = await fetch("/api/view", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, context: ctx }),
      });
      if (!viewRes.ok || !viewRes.body) {
        return patch(id, { program: fallback, streaming: false, error: viewRes.ok ? null : await readError(viewRes) });
      }
      const reader = viewRes.body.getReader();
      const decoder = new TextDecoder();
      let program = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        program += decoder.decode(value, { stream: true });
        if (!newEntry) patch(id, { program });
      }
      patch(id, { program: usable(program, ctx) ? program : fallback, streaming: false });
    } catch (err) {
      patch(id, { error: err instanceof Error ? err.message : "Something went wrong", streaming: false });
    } finally {
      setBusy(false);
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await photoToDataUrl(file));
    } catch {
      setTurns((ts) => [...ts, { id: `t_${Date.now()}`, text: "", photo: null, program: "", streaming: false, error: "That photo could not be read. Try a JPEG or PNG." }]);
    }
  }

  const hasSample = hydrated && entries.some((e) => e.sample);
  const empty = hydrated && turns.length === 0;

  return (
    <div className="oi-app">
      <header className="oi-top">
        <div>
          <h1 className="oi-wordmark">Oikos</h1>
          <p className="oi-tagline">Economy starts at home.</p>
        </div>
        <details className="oi-settings" id="settings">
          <summary>Settings</summary>
          <div className="oi-settings-body">
            <label>
              Currency
              <select value={settings.currency} onChange={(e) => useOikos.getState().setSettings({ currency: e.target.value })}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Monthly budget
              <input
                inputMode="decimal"
                placeholder="none"
                defaultValue={settings.budgetCents === null ? "" : (settings.budgetCents / 100).toFixed(2)}
                key={settings.budgetCents ?? "none"}
                onBlur={(e) => {
                  const cents = parseAmountInput(e.target.value);
                  if (cents === undefined) {
                    e.target.setCustomValidity("Use a number like 1500 or 1,500.00");
                    e.target.reportValidity();
                    return;
                  }
                  e.target.setCustomValidity("");
                  useOikos.getState().setSettings({ budgetCents: cents });
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([useOikos.getState().exportCsv()], { type: "text/csv" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = "oikos.csv";
                a.click();
              }}
            >
              Export CSV
            </button>
            {hasSample && (
              <button type="button" onClick={() => useOikos.getState().clearSample()}>
                Clear sample month
              </button>
            )}
            <p className="oi-fine">Your records stay in this browser. Only the text or photo you send is read by the model to understand it.</p>
          </div>
        </details>
      </header>

      <main className="oi-thread" aria-live="polite">
        {empty && (
          <section className="oi-empty">
            <h2>Write what you bought. Oikos keeps the books.</h2>
            <p>Type it the way you would text a friend, or snap the receipt. You get a table you can edit, the month so far, and what is left of your budget.</p>
            <div className="oi-chips">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" className="oi-chip" onClick={() => setText(x)}>
                  {x}
                </button>
              ))}
            </div>
            <div className="oi-tryrow">
              <button type="button" className="oi-sample" onClick={() => useOikos.getState().loadSample()}>
                Try with a sample month
              </button>
              <button
                type="button"
                className="oi-sample"
                onClick={async () => {
                  const blob = await (await fetch("/sample-receipt.png")).blob();
                  setPhoto(await photoToDataUrl(new File([blob], "sample-receipt.png", { type: blob.type })));
                }}
              >
                Try a sample receipt
              </button>
            </div>
            {hasSample && <p className="oi-fine">Sample month loaded. Ask “compare with last month”.</p>}
          </section>
        )}

        {turns.map((t) => (
          <article key={t.id} className="oi-turn">
            {(t.text || t.photo) && (
              <div className="oi-you">
                {t.photo && <img src={t.photo} alt="Receipt you sent" className="oi-thumb" />}
                {t.text && <p>{t.text}</p>}
              </div>
            )}
            {t.error && <p className="oi-error">{t.error}</p>}
            {t.program ? (
              <Renderer response={t.program} library={library} isStreaming={t.streaming} />
            ) : (
              t.streaming && <p className="oi-thinking">Reading…</p>
            )}
          </article>
        ))}
        <div ref={endRef} />
      </main>

      <form
        className="oi-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text, photo);
        }}
      >
        {photo && (
          <div className="oi-attached">
            <img src={photo} alt="Receipt to send" />
            <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo">
              Remove
            </button>
          </div>
        )}
        <div className="oi-row">
          <button type="button" className="oi-photo" onClick={() => fileRef.current?.click()} aria-label="Add a receipt photo">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onPhoto(e.target.files?.[0])} />
          <textarea
            rows={1}
            placeholder="rice 7.50, oil 3.80, soap 2.20…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(text, photo);
              }
            }}
            aria-label="What did you buy?"
          />
          <button type="submit" className="oi-send" disabled={busy || (!text.trim() && !photo)}>
            {busy ? "…" : "Add"}
          </button>
        </div>
      </form>
    </div>
  );
}
