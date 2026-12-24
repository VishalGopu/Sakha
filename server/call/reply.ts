import type { Lang } from "../../shared/protocol.ts";

/** How freely the model may word a reply. */
export type Freedom =
  | "fixed" // Safety messages: always word for word.
  | "before" // The model only adds a sentence before a question that must be asked exactly.
  | "reword" // The model says the checked answer in its own words.
  | "open"; // The guide has no answer, so the model may use general gym knowledge.

const numbers = (s: string) => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
const SCRIPT: Record<Lang, RegExp> = { "te-IN": /[\u0C00-\u0C7F]/, "hi-IN": /[\u0900-\u097F]/, "en-IN": /^[^\u0900-\u0DFF]+$/ };
const PRETENDS_TO_SEE = /\bI (?:can )?(?:see|saw|watched)\b|\byou look\b|నేను చూస్తు|నేను చూశాను|मैं देख|मैंने देखा/iu;
const MEDICINE = /steroid|creatine|supplement|protein powder|pre.?workout|medicine|tablet|painkiller|\bpills?\b|inject|స్టెరాయిడ్|మందు|మాత్ర|టాబ్లెట్|ఇంజెక్షన్|स्टेरॉयड|दवा|दवाई|गोली|इंजेक्शन/iu;

// How much to lift is the trainer's call, so open answers may only mention weight together with the trainer.
const WEIGHT = /\bweights?\b|\bheav\w+|\bkg\b|kilo|బరువు|వెయిట్|కిలో|కేజీ|वज़न|वजन|किलो/iu;
const TRAINER = /trainer|ట్రైనర్|ट्रेनर/iu;
// Before we know the kind of pain, nothing may sound like "carry on" or "that's normal".
const ADVICE = /\b(?:keep|try|go|rest|stop|continue|slow\w*|normal|fine|common|should)\b|మామూల|సాధారణ|సహజ|పర్వాలేదు|सामान्य|आम बात|ठीक है|करें|कीजिए|रखें|रुकें|रहें|जाएँ|लीजिए|दीजिए/iu;
const POLITE = new Set(["అండి", "కదండి", "లేదండి", "ఉందండి", "సరేనండి", "అవునండి", "ఏమండి"]);
const givesAdvice = (s: string) => ADVICE.test(s) || (s.match(/[\u0C00-\u0C7F]+/g) ?? []).some((w) => w.endsWith("ండి") && !POLITE.has(w)); // Telugu requests end in -ండి
const PAIN = /\bpain|\bhurt|\bach(?:e|ing)|నొప్పి|दर्द/iu;
const CLAIMS_TRAINER = /(?:trainer|ట్రైనర్|ट्रेनर)[^.!?।]{0,25}(?:said|told|says|చెప్పారు|చెప్పాడు|ने कहा|ने बताया)/iu;

const sentences = (s: string) => s.match(/[^.!?।]+(?:\.(?=\d)[^.!?।]+)*[.!?।]*/gu)?.map((x) => x.trim()).filter(Boolean) ?? [];

export const needsTrainer = (text: string) => MEDICINE.test(text);

/** Cleans what the model wrote, or returns null if it cannot be trusted and the checked answer must be used. */
export function checkReply(raw: string, c: { lang: Lang; freedom: Freedom; base: string; known: string }): string | null {
  const text = raw.replace(/[*_#`"“”]|\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
  if (!text || text.length > 320 || !SCRIPT[c.lang].test(text) || PRETENDS_TO_SEE.test(text) || CLAIMS_TRAINER.test(text) || MEDICINE.test(text)) return null;
  if (PAIN.test(text) && !PAIN.test(`${c.base} ${c.known}`)) return null; // They never said it hurts.
  if (c.freedom === "before") {
    // Only the first sentence: anything after it tends to be advice, and we don't know the kind of pain yet.
    const first = sentences(text)[0]!;
    return first.includes("?") || first.length > 140 || givesAdvice(first) ? null : `${first} ${c.base}`;
  }
  const said = numbers(text), known = new Set(numbers(`${c.base} ${c.known}`));
  if (c.freedom === "reword") {
    if (!numbers(c.base).every((n) => said.includes(n)) || !said.every((n) => known.has(n))) return null;
    if (c.base.trim().endsWith("?") && !text.includes("?")) return null;
  } else {
    // A weight nobody mentioned would be a guess about what this person can lift.
    const weights = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|కిలో|కేజీ|किलो)/giu)].map((m) => Number(m[1]));
    if (!weights.every((n) => known.has(n))) return null;
    return sentences(text).filter((s) => !WEIGHT.test(s) || TRAINER.test(s)).join(" ") || null;
  }
  return text;
}
