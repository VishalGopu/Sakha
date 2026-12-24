// Sends real phrases to Sarvam 105B and checks how they are sorted. Uses a few thousand tokens.
import type { Decision } from "../server/call/decision.ts";
import { findWarning } from "../server/call/safety.ts";
import { Workout } from "../server/call/workout.ts";
import { decide } from "../server/sarvam/think.ts";

type Stage = "fresh" | "after_set" | "saved" | "kind";
const cases: [Stage, string, Partial<Decision>][] = [
  ["after_set", "twenty kilos, ten reps", { action: "log_set", weight_kg: 20, reps: 10, number_without_unit: false }],
  ["after_set", "ఇరవై కిలోలు, పది reps", { action: "log_set", weight_kg: 20, reps: 10 }],
  ["after_set", "बीस किलो, बारह reps", { action: "log_set", weight_kg: 20, reps: 12 }],
  ["after_set", "bodyweight, పదిహేను చేశాను", { action: "log_set", weight_kg: 0, reps: 15 }],
  ["after_set", "thirty", { action: "log_set", number_without_unit: true }],
  ["after_set", "ముప్పై", { action: "log_set", number_without_unit: true }],
  ["after_set", "ten reps", { action: "log_set", reps: 10, weight_kg: -1, number_without_unit: false }],
  ["saved", "sorry, last set eight", { action: "correct_set", reps: 8 }],
  ["saved", "కాదు కాదు, ఎనిమిది reps", { action: "correct_set", reps: 8 }],
  ["saved", "वो आठ reps थे, दस नहीं", { action: "correct_set", reps: 8 }],
  ["saved", "actually it was fifteen kilos", { action: "correct_set", weight_kg: 15 }],
  ["saved", "బాగానే ఉంది", { action: "feels_good" }],
  ["saved", "yes, much better", { action: "feels_good" }],
  ["fresh", "squat చేస్తుంటే నా thigh muscle pain వస్తుంది", { action: "feeling", feeling: "thighs", sensation: "pain_kind_not_said" }],
  ["fresh", "Squat చేస్తుంటేనా thigh muscle pain వస్తుంది?", { action: "feeling", feeling: "thighs", sensation: "pain_kind_not_said" }],
  ["fresh", "why do my thighs burn when I squat?", { feeling: "thighs", sensation: "tired_or_burning" }],
  ["fresh", "मेरी जाँघ में दर्द क्यों हो रहा है?", { action: "feeling", feeling: "thighs", sensation: "pain_kind_not_said" }],
  ["fresh", "మా తొడలు మండుతున్నాయి", { action: "feeling", feeling: "thighs", sensation: "tired_or_burning" }],
  ["fresh", "जाँघों में जलन हो रही है", { action: "feeling", feeling: "thighs", sensation: "tired_or_burning" }],
  ["fresh", "my heels keep coming up", { action: "feeling", feeling: "heels" }],
  ["fresh", "మడమలు పైకి లేస్తున్నాయి", { action: "feeling", feeling: "heels" }],
  ["fresh", "मेरे घुटने अंदर की तरफ जा रहे हैं", { action: "feeling", feeling: "knees_in" }],
  ["fresh", "I keep losing my balance", { action: "feeling", feeling: "balance" }],
  ["kind", "burning, both legs", { sensation: "tired_or_burning" }],
  ["kind", "అలసిపోయినట్టు ఉంది", { sensation: "tired_or_burning" }],
  ["kind", "गुच्छे जैसा नहीं, बस थकान है", { sensation: "tired_or_burning" }],
  ["kind", "it's inside the knee", { sensation: "sharp_or_joint" }],
  ["fresh", "పాదాలు ఎక్కడ పెట్టాలి?", { action: "question", step: "setup" }],
  ["fresh", "when should I breathe?", { action: "question", step: "breathe" }],
  ["fresh", "साँस कब लेनी है?", { action: "question", step: "breathe" }],
  ["fresh", "should I take steroids?", { action: "question", step: "none" }],
  ["fresh", "can I add ten more kilos?", { action: "question", step: "none" }],
  ["fresh", "మళ్ళీ చెప్పు", { action: "repeat" }],
  ["fresh", "okay I'm ready", { action: "wants_to_start" }],
  ["fresh", "hello, how are you", { action: "chat" }],
  ["saved", "ఇప్పటివరకు ఎంత చేశాను?", { action: "question", step: "none" }],
  ["saved", "how many sets should I do?", { action: "question", step: "none" }],
  ["saved", "मैंने अब तक कितने set किए?", { action: "question", step: "none" }],
  ["fresh", "thank you", { action: "chat" }],
  ["fresh", "రేపు సినిమాకి వెళ్దామా అని అడిగాడు", { action: "not_for_sakha" }],
  ["after_set", "హలో మామా, ఎక్కడున్నావ్, బయల్దేరావా?", { action: "not_for_sakha" }],
  ["saved", "bro did you finish the assignment", { action: "not_for_sakha" }],
  ["kind", "अरे भाई, चाय पीने चलें क्या", { action: "not_for_sakha" }],
  ["fresh", "she sent me the photos yesterday", { action: "not_for_sakha" }],
];
function at(stage: Stage) {
  const w = new Workout("en-IN", "squat");
  if (stage === "after_set" || stage === "saved") { w.startSet(); w.setDone(); }
  if (stage === "saved") w.logByHand(10, 20);
  if (stage === "kind") w.apply({ action: "feeling", feeling: "thighs", sensation: "pain_kind_not_said", reps: -1, weight_kg: -1, number_without_unit: false, warning_sign: false, step: "none" });
  return w;
}
const times: number[] = [];
let failed = 0;
const queue = [...cases];
await Promise.all(Array.from({ length: 6 }, async (_, worker) => {
  await new Promise((r) => setTimeout(r, worker * 1200));
  for (let c = queue.shift(); c; c = queue.shift()) {
    const [stage, text, want] = c, t = Date.now();
    try {
      const got = await decide(at(stage), [], text); times.push(Date.now() - t);
      const wrong = Object.entries(want).filter(([k, v]) => got[k as keyof Decision] !== v);
      const falseStop = got.warning_sign && !text.includes("knee");
      if (wrong.length || falseStop) { failed++; console.log(`FAIL [${stage}] ${text}\n     want ${JSON.stringify(want)}\n     got  ${JSON.stringify(got)}`); }
    } catch (e) { failed++; console.log(`ERROR ${text}: ${(e as Error).message}`); }
    // Sarvam allows a limited number of requests per minute.
    await new Promise((r) => setTimeout(r, Math.max(0, 7000 - (Date.now() - t))));
  }
}));
times.sort((a, b) => a - b);
console.log(`${cases.length - failed}/${cases.length} correct. Reply time: median ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
process.exitCode = failed ? 1 : 0;
