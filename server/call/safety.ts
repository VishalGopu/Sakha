// Warning signs are found by plain rules before the model is asked, so a wrong guess by the model
// can never talk someone into continuing. The rules prefer stopping too often over missing one.
export type Warning = "emergency" | "trainer" | null;

const PAIN = "(?:pain\\w*|hurt\\w*|ach\\w+|tight\\w*|pressure|నొప్పి|పట్టేసి|दर्द|noppi|dard)";
const NEAR = "[^,.;!?।]{0,28}?";
const either = (part: string) => `(?:${part}${NEAR}${PAIN}|${PAIN}${NEAR}${part})`;
const rx = (...s: string[]) => new RegExp(s.join("|"), "iu");

const CHEST = "(?:\\bchest\\b|ఛాతీ|ఛాతి|గుండె|सीने|छाती|\\bchaa?thi\\b|\\bseene\\b)";
const JOINT = "(?:\\bknees?\\b|\\bjoints?\\b|\\belbows?\\b|\\bwrists?\\b|\\bneck\\b|\\bankles?\\b|\\bshoulders?\\b|\\bspine\\b|\\bback\\b|మోకా|కీళ్|మోచే|మణికట్టు|మెడ|భుజం|నడుము|వీపు|घुटन|जोड़|कोहनी|कलाई|गर्दन|कंध|कमर|पीठ|\\bmokal\\w*|\\bghutn\\w*)";

const EMERGENCY = rx(
  either(CHEST),
  "(?:can'?t|cannot|can not|trouble|hard to|difficult\\w*|unable to|problem|short(?:ness)? of|struggling to)[^,.;]{0,16}breath",
  "breath\\w*[^,.;]{0,22}(?:problem|trouble|difficult|issue|రావ|అంద|ఆడ|कष्ट|दिक्कत)",
  "(?:ఊపిరి|శ్వాస|oopiri)[^,.;]{0,28}(?:లేదు|ట్లేదు|కష్ట|problem|ఇబ్బంది|ledu|kashtam)",
  "(?:सांस|साँस|saans)[^,.;।]{0,28}(?:नहीं|दिक्कत|तकलीफ|मुश्किल|problem|nahi|फूल रही बहुत)",
  "\\bfaint\\w*|passed out|black(?:ed|ing)? ?out|స్పృహ|बेहोश",
);
const STOP = rx(
  "\\bsharp\\b|stabbing|shooting pain|sudden(?:ly)?[^,.;]{0,16}pain|\\bpopp(?:ed|ing)\\b|గుచ్చ|పొడిచిన|चुभ|तेज़? दर्द|अचानक[^,.;।]{0,16}दर्द|సడన్|ఒక్కసారిగా[^,.;]{0,16}నొప్పి",
  "\\bdizz\\w*|light ?headed|తల తిరు|కళ్ళు తిరు|కళ్లు తిరు|चक्कर|kallu thiru|chakkar",
  "\\bnumb\\w*|tingl\\w*|తిమ్మిరి|మొద్దుబార|सुन्न|झनझन",
  either(JOINT),
);

// "not sharp", "no knee pain", "sharp కాదు", "दर्द नहीं": remove what the member says they do NOT have.
const TERM = `(?:sharp|stabbing|dizz\\w*|numb\\w*|${CHEST}|${JOINT}|గుచ్చినట్టు|चुभने वाला|चक्कर|सुन्न)[^\\s,.;!?।]*(?:\\s+(?:(?:లో|में|mein|me|lo)\\s+)?${PAIN})?`;
const DENIED = new RegExp(
  `(?:\\b(?:no|not|isn'?t|without)\\s+(?:(?:a|an|any|really|in|my|the|feeling)\\s+){0,3}${TERM})|(?:${TERM}\\s+(?:కాదు|లేదు|లేవు|नहीं|kaadu|kadu|ledu|nahi)(?=$|[\\s,.;!?।]))`, "giu");

export function findWarning(text: string): Warning {
  const said = text.normalize("NFC").replace(/[’‘]/g, "'").replace(DENIED, " ");
  if (EMERGENCY.test(said)) return "emergency";
  if (STOP.test(said)) return "trainer";
  return null;
}
