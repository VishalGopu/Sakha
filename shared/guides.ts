// Everything Sakha may say about technique lives here, so it can be read and checked by a trainer.
// The language model picks an entry and may reword it. Questions the guide does not cover get a general answer
// from the model, checked by server/call/reply.ts.
import type { ExerciseId, Lang } from "./protocol.ts";

export type Text = Record<Lang, string>;
export interface Step { id: string; title: Text; say: Text }
export interface Feeling {
  id: string;
  /** Told to the model so it can match what the member says. */
  means: string;
  /** "ask" = could be effort or injury, so ask first. "fix" = a form problem, so give the fix. */
  kind: "ask" | "fix";
  step: number;
  say: Text;
}
export interface Guide { name: Text; steps: Step[]; feelings: Feeling[] }

const t = (en: string, te: string, hi: string): Text => ({ "en-IN": en, "te-IN": te, "hi-IN": hi });

export const GUIDES: Record<ExerciseId, Guide> = {
  squat: {
    name: t("Squat", "Squat", "Squat"),
    steps: [
      { id: "setup", title: t("Set up", "నిలబడే తీరు", "खड़े होना"), say: t(
        "Stand with your feet about shoulder width apart, toes turned out a little.",
        "కాళ్ళు భుజాల వెడల్పులో పెట్టి నిలబడండి. కాలి వేళ్ళు కొంచెం బయటికి ఉంచండి.",
        "पैर कंधों जितने खोलकर खड़े हों। पंजे थोड़े बाहर की ओर रखें।") },
      { id: "move", title: t("Move", "కదలిక", "कैसे करें"), say: t(
        "Sit back and down as if onto a chair, then push the floor away to stand up.",
        "కుర్చీలో కూర్చున్నట్టు నెమ్మదిగా కిందికి వెళ్ళండి. తర్వాత నేలను నెడుతూ పైకి లేవండి.",
        "जैसे कुर्सी पर बैठते हैं, वैसे धीरे से नीचे जाएँ। फिर ज़मीन को दबाते हुए ऊपर उठें।") },
      { id: "breathe", title: t("Breathe", "ఊపిరి", "साँस"), say: t(
        "Breathe in on the way down, and out as you stand up.",
        "కిందికి వెళ్ళేటప్పుడు ఊపిరి తీసుకోండి. పైకి లేచేటప్పుడు వదలండి.",
        "नीचे जाते हुए साँस लें, ऊपर आते हुए छोड़ें।") },
      { id: "avoid", title: t("Avoid", "ఇది వద్దు", "यह न करें"), say: t(
        "Don't let your heels lift or your knees fall inward.",
        "మడమలు పైకి లేవకూడదు. మోకాళ్ళు లోపలికి రాకూడదు.",
        "एड़ियाँ न उठने दें, और घुटनों को अंदर की ओर न आने दें।") },
    ],
    feelings: [
      { id: "thighs", kind: "ask", step: 1, means: "pain, ache, burning or tightness in the thighs, hips or glutes", say: t(
        "That's normal. Squats work your thighs. Rest, then go a little slower on the next set.",
        "అది మామూలే. Squats లో తొడ కండరాలే పని చేస్తాయి. కొంచెం rest తీసుకుని, next set కొంచెం నెమ్మదిగా చేయండి.",
        "यह सामान्य है। Squats में जाँघों पर ही ज़ोर पड़ता है। थोड़ा rest करें, और अगला set थोड़ा धीरे करें।") },
      { id: "heels", kind: "fix", step: 3, means: "heels lifting, or falling forward onto the toes", say: t(
        "Keep your whole foot on the floor. Go slower, and don't go as low this time.",
        "పాదం మొత్తం నేల మీదే ఉంచండి. నెమ్మదిగా చేయండి, ఈసారి మరీ కిందికి వెళ్ళకండి.",
        "पूरा पैर ज़मीन पर रखें। धीरे करें, और इस बार ज़्यादा नीचे न जाएँ।") },
      { id: "knees_in", kind: "fix", step: 3, means: "knees going inward or wobbling, without pain", say: t(
        "Point your knees the same way as your toes. Try it without extra weight first.",
        "మోకాళ్ళు కాలి వేళ్ళ వైపే ఉంచండి. ముందు అదనపు బరువు లేకుండా try చేయండి.",
        "घुटने पंजों की दिशा में रखें। पहले बिना extra वज़न के करके देखें।") },
      { id: "balance", kind: "fix", step: 0, means: "losing balance, feeling unstable", say: t(
        "Stand a little wider and hold something steady while you practise.",
        "కాళ్ళు కొంచెం వెడల్పుగా పెట్టండి. Practice చేసేటప్పుడు గట్టిగా ఉన్న దేన్నైనా పట్టుకోండి.",
        "पैर थोड़े और खोलें, और practice करते समय किसी मज़बूत चीज़ को पकड़ें।") },
    ],
  },
  curl: {
    name: t("Dumbbell curl", "Dumbbell curl", "Dumbbell curl"),
    steps: [
      { id: "setup", title: t("Set up", "నిలబడే తీరు", "खड़े होना"), say: t(
        "Stand tall with a dumbbell in each hand and your arms straight down.",
        "నిటారుగా నిలబడండి. రెండు చేతుల్లో dumbbells పట్టుకుని, చేతులు కిందికి చాచండి.",
        "सीधे खड़े हों। दोनों हाथों में dumbbell पकड़ें और बाज़ू नीचे सीधे रखें।") },
      { id: "grip", title: t("Grip", "పట్టు", "पकड़"), say: t(
        "Turn your palms forward and keep your wrists straight.",
        "అరచేతులు ముందు వైపుకి తిప్పండి. మణికట్టు నిటారుగా ఉంచండి.",
        "हथेलियाँ सामने की ओर रखें और कलाई सीधी रखें।") },
      { id: "move", title: t("Move", "కదలిక", "कैसे करें"), say: t(
        "Keep your elbows by your sides, lift slowly, then lower even slower.",
        "మోచేతులు నడుము పక్కనే ఉంచండి. నెమ్మదిగా పైకి ఎత్తి, ఇంకా నెమ్మదిగా దించండి.",
        "कोहनियाँ कमर के पास रखें। धीरे से ऊपर उठाएँ, और उससे भी धीरे नीचे लाएँ।") },
      { id: "avoid", title: t("Avoid", "ఇది వద్దు", "यह न करें"), say: t(
        "Don't swing your body to lift the weight.",
        "బరువు ఎత్తడానికి శరీరాన్ని ఊపకండి.",
        "वज़न उठाने के लिए शरीर को न झुलाएँ।") },
    ],
    feelings: [
      { id: "arms", kind: "ask", step: 2, means: "pain, ache, burning or tightness in the front of the upper arm, biceps or forearm", say: t(
        "That's normal. Curls work the front of your upper arm. Rest, then lower the weight slowly.",
        "అది మామూలే. Curls లో చేతి కండరాలే పని చేస్తాయి. Rest తీసుకుని, బరువును నెమ్మదిగా దించండి.",
        "यह सामान्य है। Curls में बाज़ू की मांसपेशियाँ ही काम करती हैं। Rest करें, फिर वज़न धीरे नीचे लाएँ।") },
      { id: "shoulder_work", kind: "fix", step: 2, means: "feels it working in the shoulder instead of the arm, without pain", say: t(
        "Use a lighter weight and keep your elbows by your sides.",
        "తక్కువ బరువు తీసుకోండి. మోచేతులు నడుము పక్కనే ఉంచండి.",
        "हल्का वज़न लें और कोहनियाँ कमर के पास रखें।") },
      { id: "swinging", kind: "fix", step: 3, means: "body swinging or leaning back to lift", say: t(
        "The weight may be too heavy. Go lighter and stand still while you lift.",
        "బరువు ఎక్కువై ఉండొచ్చు. తక్కువ బరువుతో, కదలకుండా నిలబడి చేయండి.",
        "वज़न शायद ज़्यादा है। हल्का वज़न लें और बिना हिले उठाएँ।") },
      { id: "wrist_bend", kind: "fix", step: 1, means: "wrists bending, without pain", say: t(
        "Keep your wrist in line with your arm. Go lighter if it still bends.",
        "మణికట్టు చేతికి నేరుగా ఉంచండి. ఇంకా వంగుతుంటే బరువు తగ్గించండి.",
        "कलाई को बाज़ू की सीध में रखें। फिर भी मुड़े तो वज़न कम करें।") },
    ],
  },
  row: {
    name: t("Seated row", "Seated row", "Seated row"),
    steps: [
      { id: "setup", title: t("Set up", "కూర్చునే తీరు", "बैठना"), say: t(
        "Sit tall with your feet on the platform and your knees slightly bent.",
        "నిటారుగా కూర్చోండి. పాదాలు platform మీద పెట్టి, మోకాళ్ళు కొంచెం వంచండి.",
        "सीधे बैठें। पैर platform पर रखें और घुटने थोड़े मोड़ें।") },
      { id: "grip", title: t("Grip", "పట్టు", "पकड़"), say: t(
        "Hold the close handle with your palms facing each other.",
        "దగ్గరి handle పట్టుకోండి. అరచేతులు ఒకదానికొకటి ఎదురుగా ఉండాలి.",
        "पास वाला handle पकड़ें, हथेलियाँ आमने-सामने रहें।") },
      { id: "move", title: t("Move", "కదలిక", "कैसे करें"), say: t(
        "Pull the handle to your stomach, squeeze your back, then return slowly.",
        "Handle ని పొట్ట వైపు లాగండి. వీపు కండరాలు బిగించి, నెమ్మదిగా తిరిగి వదలండి.",
        "Handle को पेट की ओर खींचें, पीठ को कसें, फिर धीरे से वापस जाएँ।") },
      { id: "avoid", title: t("Avoid", "ఇది వద్దు", "यह न करें"), say: t(
        "Don't swing your back to pull the weight.",
        "బరువు లాగడానికి వీపును ముందుకి వెనక్కి ఊపకండి.",
        "वज़न खींचने के लिए पीठ को आगे-पीछे न झुलाएँ।") },
    ],
    feelings: [
      { id: "upper_back", kind: "ask", step: 2, means: "ache, burning or tightness in the upper or middle back, or the arms", say: t(
        "That's normal. Rows work your back and arms. Rest, then return the handle slowly.",
        "అది మామూలే. Row లో వీపు, చేతి కండరాలు పని చేస్తాయి. Rest తీసుకుని, handle నెమ్మదిగా వదలండి.",
        "यह सामान्य है। Row में पीठ और बाज़ू काम करते हैं। Rest करें, फिर handle धीरे वापस छोड़ें।") },
      { id: "lower_back", kind: "ask", step: 3, means: "feels it in the lower back", say: t(
        "Sit tall and keep your back still. Go lighter on the next set.",
        "నిటారుగా కూర్చుని, వీపు కదలకుండా ఉంచండి. Next set తక్కువ బరువుతో చేయండి.",
        "सीधे बैठें और पीठ को स्थिर रखें। अगला set हल्के वज़न से करें।") },
      { id: "arms_only", kind: "fix", step: 2, means: "feels it only in the arms, not the back, without pain", say: t(
        "Pull your elbows back, not your hands. Go a little lighter.",
        "చేతులతో కాదు, మోచేతులను వెనక్కి లాగండి. బరువు కొంచెం తగ్గించండి.",
        "हाथों से नहीं, कोहनियों को पीछे खींचें। वज़न थोड़ा कम करें।") },
      { id: "swinging", kind: "fix", step: 3, means: "body rocking or swinging", say: t(
        "The weight may be too heavy. Go lighter and keep your back still.",
        "బరువు ఎక్కువై ఉండొచ్చు. తగ్గించి, వీపు కదలకుండా చేయండి.",
        "वज़न शायद ज़्यादा है। कम करें और पीठ स्थिर रखें।") },
    ],
  },
};
