// Prints whole conversations so a person can judge how natural the replies are. Checks that they are not canned.
import { needsTrainer } from "../server/call/reply.ts";
import { Workout } from "../server/call/workout.ts";
import type { Turn } from "../server/sarvam/chat.ts";
import { wordReply } from "../server/sarvam/talk.ts";
import { decide } from "../server/sarvam/think.ts";
import type { ExerciseId, Lang } from "../shared/protocol.ts";

const talks: [Lang, ExerciseId, string[]][] = [
  ["te-IN", "squat", ["హలో సఖా", "squat చేస్తుంటే నా thigh muscle pain వస్తుంది", "మండుతున్నట్టు ఉంది రెండు కాళ్ళలో", "SET", "20 కిలోలు 10 reps", "ఇంకా తొడలు మండుతున్నాయి", "ఎన్ని sets చేయాలి?", "ఇప్పటివరకు ఎంత చేశాను?"]],
  ["hi-IN", "curl", ["मेरी कलाई मुड़ जाती है", "SET", "साढ़े सात किलो, बारह बार", "अच्छा लगा", "curl से कौन सी muscle बनती है?", "रोज़ curl कर सकते हैं क्या?", "creatine लेना चाहिए क्या?"]],
  ["en-IN", "squat", ["my heels keep coming up", "why do my heels lift?", "SET", "bodyweight, ten reps", "felt okay but I lost balance once", "should I eat before the gym?", "can I add ten more kilos?", "my knee hurts a bit"]],
];
const times: number[] = [];
let canned = 0, total = 0;
const out = await Promise.all(talks.map(async ([lang, exercise, lines]) => {
  const w = new Workout(lang, exercise), history: Turn[] = [{ role: "assistant", content: w.greet() }], log = [`\n${lang} ${exercise}`];
  for (const line of lines) {
    if (line === "SET") { w.startSet(); history.push({ role: "assistant", content: w.setDone()! }); log.push("  (did a set)"); continue; }
    const t = Date.now();
    let answer = w.checkWarning(line), how = "fixed", base = answer ?? "";
    if (!answer) {
      base = w.apply(await decide(w, history, line)); how = needsTrainer(line) ? "fixed" : w.freedom;
      answer = how === "fixed" ? base : await wordReply(w, history, line, base);
      times.push(Date.now() - t);
      if (how !== "fixed") { total++; if (answer === base) canned++; }
    }
    history.push({ role: "user", content: line }, { role: "assistant", content: answer });
    log.push(`  you:   ${line}`, `  sakha: ${answer}   [${how}${how !== "fixed" && answer === base ? ", CANNED" : ""}, ${Date.now() - t} ms]`);
  }
  return log.join("\n");
}));
console.log(out.join("\n"));
times.sort((a, b) => a - b);
console.log(`\n${canned} of ${total} fell back to fixed wording. Total thinking time: median ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
process.exitCode = canned > total / 4 ? 1 : 0;
