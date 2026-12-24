import { GUIDES } from "../../shared/guides.ts";
import { decisionSchema, groundNumbers, jsonSchema, type Decision } from "../call/decision.ts";
import type { Workout } from "../call/workout.ts";
import { apiKey, SARVAM_URL } from "./config.ts";

export interface Turn { role: "user" | "assistant"; content: string }

const LANGUAGE = { "te-IN": "Telugu", "hi-IN": "Hindi", "en-IN": "simple English" };
const ASKED = {
  none: "Nothing specific.",
  log: "How much weight and how many reps they did.",
  reps: "How many reps they did. A bare number is reps.",
  weight: "What weight they used. A bare number is kilos.",
  unit: "Whether the number they gave was reps or kilos. Use that earlier number.",
  feel: "How the set felt.",
  kind: "Whether the feeling is a tired or burning muscle, or a sharp pain or joint pain. Set sensation from the answer.",
};

function instructions(w: Workout): string {
  const g = GUIDES[w.state.exercise];
  const last = w.state.sets.at(-1);
  return `You sort what a gym beginner says during a voice call. Speech may mix Telugu, Hindi and English and may contain small recognition mistakes and missing punctuation. Return JSON only.

Exercise: ${g.name["en-IN"]}
Sets saved: ${w.state.sets.length}${last ? `. Last set: ${last.weightKg} kg, ${last.reps} reps` : ""}. A finished set is waiting for its numbers: ${w.state.needsLog ? "yes" : "no"}.
The app last asked: ${ASKED[w.asked]}

action:
- log_set: gives the reps or weight of a set just done.
- correct_set: fixes numbers already given ("sorry, eight", "change last set to six", "కాదు, ఆరు").
- feeling: describes pain, ache, burning, tightness, balance or a form problem in their body. Any body complaint is "feeling", never "log_set" or "question", even if they also ask why.
- feels_good: says the set was fine or better, or answers yes to "did that feel better".
- question: asks how to do this exercise, or anything about training, weight, food or health.
- repeat: wants the last thing said again.
- wants_to_start: is ready to begin a set.
- wants_to_end: wants to finish the call.
- chat: a greeting or thanks said to the app, such as "hello" or "thank you".
- not_for_sakha: talk with a friend, a phone call, music, TV, or anything unrelated to this workout. The microphone also picks up people nearby. Examples: "shall we go to the movies tomorrow", "bro, where are you", "అన్నా, బస్ వచ్చిందా", "भाई, कल मिलते हैं".
- unclear: seems meant for the app, but the meaning is not clear.

reps: whole number, or -1 if not said. weight_kg: kilos, 0 only if they say bodyweight or no weight, or -1 if weight was not mentioned. Understand number words in every language.
number_without_unit: true only if they said exactly one number, did not say reps, times, kilos or kg, and the app did not ask for just reps or just weight.
feeling: the closest match, "other" for a body complaint that matches none, "none" if there is no complaint.
${g.feelings.map((f) => `  ${f.id}: ${f.means}`).join("\n")}
sensation:
  tired_or_burning: a muscle that is tired, burning, sore or heavy. "మండుతోంది" and "जलन" mean burning and belong here.
  sharp_or_joint: only if they say sharp, stabbing or sudden, or name a joint such as the knee, elbow or wrist.
  pain_kind_not_said: they say pain, hurts, నొప్పి or दर्द about a muscle without saying what kind.
  none: no complaint.
warning_sign: true for chest pain, trouble breathing, dizziness, numbness, sharp or sudden pain, or joint pain. False for tired or burning muscles.
step: for a question or repeat, the guide step that answers it, or "none" if no step answers it.
${g.steps.map((s) => `  ${s.id}: ${s.say["en-IN"]}`).join("\n")}
chat_reply: only for action chat, one short friendly sentence in ${LANGUAGE[w.lang]} with no exercise or health advice. Otherwise an empty string.`;
}

/** Sarvam 105B sorts one utterance into a checked decision. */
export async function decide(w: Workout, history: Turn[], text: string, signal?: AbortSignal): Promise<Decision> {
  const timeout = AbortSignal.timeout(8000);
  const res = await fetch(`${SARVAM_URL}/v2/chat/completions`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey(), "content-type": "application/json" },
    body: JSON.stringify({
      model: "sarvam-105b-conversations", temperature: 0, max_tokens: 400,
      messages: [{ role: "system", content: instructions(w) }, ...history.slice(-6), { role: "user", content: text.replace(/\?/g, "") }],
      response_format: { type: "json_schema", json_schema: { name: "decision", strict: true, schema: jsonSchema(w.state.exercise) } },
    }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`Sarvam 105B ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const decision = decisionSchema(w.state.exercise).parse(JSON.parse(body.choices?.[0]?.message?.content ?? ""));
  return groundNumbers(decision, text, w.asked);
}
