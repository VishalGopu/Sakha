import type { Lang } from "../../shared/protocol.ts";
import { apiKey, SARVAM_URL } from "./config.ts";

const VOICE: Record<Lang, string> = {
  "te-IN": "sravani_te_companion", "hi-IN": "kavya_hi_conversational", "en-IN": "sanchita_en_companion",
};

/** Bulbul v4 Flash: yields 24 kHz PCM16 while the rest is still being made. */
export async function* speak(text: string, lang: Lang, signal: AbortSignal): AsyncGenerator<Buffer> {
  const res = await fetch(`${SARVAM_URL}/text-to-speech/stream`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey(), "content-type": "application/json" },
    body: JSON.stringify({
      text, language_code: lang, model: "bulbul:v4-flash", speaker: VOICE[lang],
      output_audio_codec: "linear16", speech_sample_rate: 24000,
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
  });
  if (!res.ok || !res.body) throw new Error(`Bulbul ${res.status}: ${(await res.text()).slice(0, 200)}`);
  let rest = Buffer.alloc(0);
  for await (const chunk of res.body) {
    // A network chunk can end halfway through a 2-byte sample.
    const data = Buffer.concat([rest, chunk]);
    const even = data.length - (data.length % 2);
    rest = data.subarray(even);
    if (even) yield data.subarray(0, even);
  }
}
