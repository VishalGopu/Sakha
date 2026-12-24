import { GUIDES } from "../../shared/guides.ts";
import { checkReply } from "../call/reply.ts";
import type { Workout } from "../call/workout.ts";
import { chat, type Turn } from "./chat.ts";

const STYLE = {
  "te-IN": "Telugu as people speak it in Hyderabad gyms, in Telugu script, with everyday English gym words such as set, reps and rest. Use the polite మీరు form",
  "hi-IN": "everyday spoken Hindi in Devanagari, with common English gym words such as set, reps and rest. Use आप, and feminine verbs for yourself",
  "en-IN": "simple Indian English",
};
const TASK = {
  before: "Write ONE short sentence that shows you understood exactly what they said, naming the body part or problem they named. The app adds its own question after it, so do not ask anything, give advice, or say whether it is normal.",
  reword: "The checked answer below is correct and complete. Give it as a natural reply to what they just said. Begin by reacting to their own words, then say it in fresh words of your own; do not copy it word for word. Keep the meaning of every instruction, every number as digits, and any question in it. Do not add any other exercise or health advice.",
  open: "The guide has no answer, so use well known, safe, beginner gym knowledge and answer directly. Questions about what they have done so far are answered from the workout above. Do not suggest changing the weight. If it depends on their body, an injury, a medical condition, or how much weight they should add, say their trainer should decide. If you cannot tell what they meant, ask them to say it again.",
};

/** What the model is told about the workout so far. Numbers in here may be used in replies. */
function facts(w: Workout): string {
  const sets = w.state.sets.map((s, i) => `Set ${i + 1}: ${s.weightKg ? `${s.weightKg} kg` : "bodyweight"}, ${s.reps} reps${s.seconds ? `, ${s.seconds} seconds` : ""}`);
  const rest = w.state.restEndsAt ? Math.round((w.state.restEndsAt - Date.now()) / 1000) : 0;
  return [`Sets done: ${sets.length}`, ...sets, rest > 0 ? `Rest left: ${rest} seconds` : ""].filter(Boolean).join("\n");
}

/** Words the reply for this moment. Falls back to the checked answer if the model is slow or breaks a rule. */
export async function wordReply(w: Workout, history: Turn[], heard: string, base: string, signal?: AbortSignal): Promise<string> {
  const { freedom } = w;
  if (freedom === "fixed") return base;
  const g = GUIDES[w.state.exercise], known = facts(w);
  const system = `You are Sakha, a warm, calm gym companion on a live voice call with a beginner doing ${g.name["en-IN"]}. You hear them but cannot see them.
Speak ${STYLE[w.lang]}. This is spoken aloud: one to three short sentences, under 35 words, no lists, symbols or emoji. React to what they actually said. Do not repeat wording you used earlier in the call, and do not start every reply the same way. You have not spoken to their trainer and do not know their plan. Never invent facts about them, and do not assume whether they are a man or a woman.

Workout so far:
${known}

Exercise guide:
${g.steps.map((s) => `- ${s.say["en-IN"]}`).join("\n")}

${TASK[freedom]}${freedom === "reword" ? `\nChecked answer: ${base}` : ""}
Reply with only the words to speak.`;
  try {
    const raw = await chat([{ role: "system", content: system }, ...history.slice(-8), { role: "user", content: heard }], { temperature: 0.7, max_tokens: 200 }, 2500, signal);
    const reply = checkReply(raw, { lang: w.lang, freedom, base, known: `${known} ${heard}` });
    if (!reply) console.warn(`reply not used (${freedom}): ${raw.slice(0, 200)}`);
    return reply ?? base;
  } catch (e) {
    if (!signal?.aborted) console.warn(`reply: ${(e as Error).message}`);
    return base;
  }
}
