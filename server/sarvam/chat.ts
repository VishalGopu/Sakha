import { setTimeout } from "node:timers/promises";
import { apiKey, SARVAM_URL } from "./config.ts";

export interface Turn { role: "user" | "assistant"; content: string }

/** One request to Sarvam 105B. Returns the text of the answer. */
export async function chat(messages: { role: string; content: string }[], options: Record<string, unknown>, timeoutMs: number, signal?: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const limit = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const send = () => fetch(`${SARVAM_URL}/v2/chat/completions`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey(), "content-type": "application/json" },
    body: JSON.stringify({ model: "sarvam-105b-conversations", messages, ...options }),
    signal: limit,
  });
  let res = await send();
  // Sarvam limits requests per minute for each key. A short wait is often enough.
  for (const wait of [400, 900]) {
    if (res.status !== 429 && res.status !== 503) break;
    await res.body?.cancel();
    await setTimeout(wait + Math.random() * 200, undefined, { signal: limit });
    res = await send();
  }
  if (!res.ok) throw new Error(`Sarvam 105B ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content ?? "";
}
