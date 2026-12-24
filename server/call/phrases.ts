import type { Lang } from "../../shared/protocol.ts";

type Row = Record<Lang, string>;
const p = (en: string, te: string, hi: string): Row => ({ "en-IN": en, "te-IN": te, "hi-IN": hi });

/** Fixed sentences. {name} parts are filled in by say(). */
const PHRASES = {
  greet: p("Let's do the {exercise}. {setup} Tap Start set when you're ready, or ask me anything.",
    "{exercise} చేద్దాం. {setup} Ready అయితే Start set నొక్కండి. ఏదైనా అడగొచ్చు.",
    "चलिए {exercise} करते हैं। {setup} तैयार हों तो Start set दबाएँ। कुछ भी पूछ सकते हैं।"),
  hello: p("I'm here. Tell me how it feels, or tap Start set.", "నేను ఇక్కడే ఉన్నాను. ఎలా అనిపిస్తుందో చెప్పండి, లేదా Start set నొక్కండి.", "मैं यहीं हूँ। बताइए कैसा लग रहा है, या Start set दबाइए।"),
  ask_log: p("Good. How much weight, and how many reps?", "బాగుంది. ఎంత బరువు, ఎన్ని reps చేశారు?", "बढ़िया। कितना वज़न और कितने reps किए?"),
  ask_reps: p("How many reps did you do?", "ఎన్ని reps చేశారు?", "कितने reps किए?"),
  ask_weight: p("How much weight? You can say bodyweight.", "ఎంత బరువు? బరువు లేకపోతే bodyweight అని చెప్పండి.", "कितना वज़न? बिना वज़न के किया तो bodyweight बोलें।"),
  ask_unit: p("Was that reps or kilos?", "అది reps ఆ, kilos ఆ?", "यह reps थे या kilo?"),
  which_set: p("Should I change your last set? If it's a new set, tap Start set first.", "చివరి set మార్చాలా? కొత్త set అయితే ముందు Start set నొక్కండి.", "क्या पिछला set बदलूँ? नया set हो तो पहले Start set दबाएँ।"),
  saved: p("{weight}, {reps} reps. Saved. Rest now.", "{weight}, {reps} reps. Save చేశాను. ఇప్పుడు rest తీసుకోండి.", "{weight}, {reps} reps. Save कर दिया। अब rest करें।"),
  how_feel: p("How did that feel?", "ఎలా అనిపించింది?", "कैसा लगा?"),
  better: p("Did that feel better?", "ఈసారి బాగా అనిపించిందా?", "इस बार बेहतर लगा?"),
  too_fast: p("That was quick. Go slower next time.", "కొంచెం fast గా చేశారు. Next time నెమ్మదిగా చేయండి.", "थोड़ा जल्दी किया। अगली बार धीरे करें।"),
  changed: p("Changed the last set to {weight}, {reps} reps.", "చివరి set ని {weight}, {reps} reps కి మార్చాను.", "पिछला set {weight}, {reps} reps कर दिया।"),
  nothing_to_change: p("There's no set to change yet.", "మార్చడానికి ఇంకా ఏ set లేదు.", "बदलने के लिए अभी कोई set नहीं है।"),
  ask_kind: p("Is it a tired, burning feeling in the muscle? Or a sharp pain, or pain in a joint?",
    "అది కండరం అలసిపోయి మండుతున్నట్టుందా? లేక గుచ్చినట్టు నొప్పా, కీళ్ళలో నొప్పా?",
    "क्या मांसपेशी में थकान या जलन जैसा है? या चुभने वाला दर्द, या जोड़ में दर्द?"),
  effort_unknown: p("I'm not sure about that one. Rest for now, and ask your trainer before the next set.",
    "దీని గురించి నాకు ఖచ్చితంగా తెలియదు. ఇప్పుడు rest తీసుకోండి. Next set ముందు trainer ని అడగండి.",
    "इसके बारे में मुझे पक्का नहीं पता। अभी rest करें, और अगले set से पहले trainer से पूछें।"),
  stop: p("Please stop this exercise now. Show your trainer where it hurts before you continue.",
    "ఈ exercise ఇప్పుడే ఆపండి. కొనసాగించే ముందు ఎక్కడ నొప్పి ఉందో మీ trainer కి చూపించండి.",
    "यह exercise अभी रोक दें। आगे करने से पहले trainer को दिखाएँ कि दर्द कहाँ है।"),
  emergency: p("Stop now and sit down. Call someone near you, and get emergency medical help. In India, call 112.",
    "వెంటనే ఆపి కూర్చోండి. పక్కన ఉన్నవారిని పిలవండి. Emergency medical help తీసుకోండి. 112 కి call చేయండి.",
    "तुरंत रुकें और बैठ जाएँ। पास में किसी को बुलाएँ और emergency medical help लें। 112 पर call करें।"),
  still_stopped: p("Please don't continue yet. Talk to your trainer first.", "ఇంకా కొనసాగించకండి. ముందు trainer తో మాట్లాడండి.", "अभी आगे न करें। पहले trainer से बात करें।"),
  resumed: p("Okay. Start light, and stop if it hurts again.", "సరే. తక్కువ బరువుతో మొదలుపెట్టండి. మళ్ళీ నొప్పి వస్తే ఆపేయండి.", "ठीक है। हल्के वज़न से शुरू करें, और फिर दर्द हो तो रुक जाएँ।"),
  whats_wrong: p("Okay, stop there. What do you feel, and where?", "సరే, అక్కడే ఆపండి. ఏమనిపిస్తోంది, ఎక్కడ?", "ठीक है, वहीं रुकें। क्या महसूस हो रहा है, और कहाँ?"),
  good: p("Great. Start the next set when you're ready.", "బాగుంది. Ready అయినప్పుడు next set మొదలుపెట్టండి.", "बहुत बढ़िया। तैयार हों तो अगला set शुरू करें।"),
  dont_know: p("I can't answer that safely. Please ask your trainer.", "దీనికి నేను ఖచ్చితంగా చెప్పలేను. మీ trainer ని అడగండి.", "यह मैं पक्का नहीं बता सकती। अपने trainer से पूछें।"),
  tap_start: p("Tap Start set when you're ready.", "Ready అయితే Start set నొక్కండి.", "तैयार हों तो Start set दबाएँ।"),
  tap_end: p("Tap End to finish the call.", "Call ముగించడానికి End నొక్కండి.", "Call ख़त्म करने के लिए End दबाएँ।"),
  no_answer: p("I'm having trouble answering right now. Try again in a moment.", "ఇప్పుడు జవాబు చెప్పడంలో చిన్న ఇబ్బంది ఉంది. కొద్దిసేపటి తర్వాత మళ్ళీ చెప్పండి.", "अभी जवाब देने में दिक्कत हो रही है। थोड़ी देर में फिर से बोलिए।"),
  not_clear: p("Sorry, I didn't get that. Say it once more?", "సరిగ్గా వినిపించలేదు. మళ్ళీ చెప్తారా?", "ठीक से समझ नहीं आया। फिर से बोलेंगे?"),
} satisfies Record<string, Row>;

export type PhraseId = keyof typeof PHRASES;
export function say(lang: Lang, id: PhraseId, vars: Record<string, string | number> = {}): string {
  return PHRASES[id][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}
export function weightText(lang: Lang, kg: number): string {
  if (kg === 0) return "Bodyweight";
  return `${kg} ${{ "en-IN": "kilos", "te-IN": "కిలోలు", "hi-IN": "किलो" }[lang]}`;
}
