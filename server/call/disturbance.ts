import { findWarning } from "./safety.ts";

/** interrupt: stop Sakha and answer now. check: keep talking until the model says it was meant for Sakha. hold: let Sakha finish, then answer. ignore: not meant for Sakha. hush: just go quiet. */
export type Verdict = "interrupt" | "check" | "hold" | "ignore" | "hush";

const FILLER = new Set("um umm uh uhh hm hmm mm mmm mhm ah aah oh ooh huh ha eh er ఊ ఊఁ ఉమ్ హ్మ్ హూ ఆ ఆఁ అబ్బా హ ఓహ్ ఓ हम्म हूँ हूं ऊँ आह ओह ओ उफ़ उफ".split(" "));
// "Yes" and "okay" while Sakha talks mean "go on", not "stop".
const NODS = new Set("ok okay yes yeah yep right haan han avunu sare అవును సరే ఓకే హా హాఁ हाँ हां ओके ठीक है अच्छा जी".split(" "));
const HUSH = new Set("stop wait pause quiet ఆగు ఆగండి ఆపు ఆపండి रुको रुकिए रुकें बस चुप".split(" "));
const NUMBER = /\d|\b(?:reps?|kilos?|kgs?)\b|కిలో|కేజీ|किलो/iu;

// Words that belong to a workout call. Other talk may be someone nearby.
const GYM = new RegExp([
  "\\b(?:sakha|squats?|curls?|rows?|reps?|sets?|kilos?|kgs?|weights?|dumb ?bells?|bar|machine|cable|grip|rest|form|posture|pain\\w*|hurt\\w*|burn\\w*|sore|tired|tight|breath\\w*|muscles?|thighs?|knees?|heels?|toes|foot|feet|legs?|back|chest|shoulders?|elbows?|wrists?|arms?|biceps?|forearms?|neck|hips?|glutes?|trainer|exercise|workout)\\b",
  "నొప్పి|మండు|మంట|అలసి|తొడ|మోకా|మడమ|కాళ్|కాలి|పాదం|నడుము|వీపు|భుజ|మోచే|మణికట్టు|చేతు|మెడ|కండర|ఊపిరి|బరువు|కిలో|రెప్|సెట్|స్క్వాట్|ఎక్సర్|ట్రైనర్|సఖా",
  "दर्द|जलन|थक|जाँघ|जांघ|घुटन|एड़ी|पैर|कमर|पीठ|कंध|कोहनी|कलाई|हाथ|बाज़ू|गर्दन|मांसपेशी|साँस|सांस|वज़न|वजन|किलो|रेप|सेट|स्क्वाट|ट्रेनर|सखा",
].join("|"), "iu");
export const isAboutWorkout = (text: string) => GYM.test(text.normalize("NFC"));

const words = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

/** Share of neighbouring word pairs that Sakha is saying too, in the same order. */
function echoShare(heard: string[], said: string): number {
  if (heard.length < 2) return 0;
  const own = words(said), pairs = new Set(own.slice(1).map((w, i) => `${own[i]} ${w}`));
  return heard.slice(1).filter((w, i) => pairs.has(`${heard[i]} ${w}`)).length / (heard.length - 1);
}

export function isFiller(text: string): boolean { return words(text).every((w) => FILLER.has(w)); }
export function isEcho(text: string, said: string): boolean {
  const heard = words(text);
  return heard.length >= 5 && echoShare(heard, said) >= 0.6;
}

/** What to do with words heard while Sakha is thinking or talking. */
export function whileBusy(text: string, c: { said: string; asked: boolean; close: boolean }): Verdict {
  const heard = words(text);
  if (isFiller(text) || isEcho(text, c.said)) return "ignore";
  if (findWarning(text)) return "interrupt"; // Pain and danger always get through, however short or quiet.
  if (heard.length <= 2 && heard.some((w) => HUSH.has(w)) && c.close) return "hush";
  if (!c.asked && (heard.every((w) => NODS.has(w) || FILLER.has(w)) || echoShare(heard, c.said) >= 0.6)) return "ignore";
  if (c.close && (heard.length >= 3 || (heard.length === 2 && NUMBER.test(text)))) return isAboutWorkout(text) ? "interrupt" : "check";
  return "hold";
}

/** Tells a voice at the phone from a fan or people further away, by loudness. */
export class Loudness {
  private floor = -60;
  private peak = -90;
  private voice: number | null = null;

  hear(pcm: Buffer) {
    let sum = 0;
    const n = pcm.length >> 1;
    if (!n) return;
    for (let i = 0; i < n; i++) sum += pcm.readInt16LE(i * 2) ** 2;
    const db = Math.max(-90, 10 * Math.log10(sum / n / 32768 ** 2 + 1e-9));
    this.floor += (db - this.floor) * (db < this.floor ? 0.3 : 0.01);
    this.peak = Math.max(this.peak, db);
  }
  /** True if this turn stands out from the room and is about as loud as the member usually is. */
  get close() { return this.peak >= this.floor + 8 && (this.voice === null || this.peak >= this.voice - 14); }
  /** Call at the end of each turn. learn: the turn was clearly the member talking to Sakha. */
  endTurn(learn: boolean) {
    if (learn) this.voice = this.voice === null ? this.peak : this.voice + (this.peak - this.voice) * 0.3;
    this.peak = -90;
  }
}
