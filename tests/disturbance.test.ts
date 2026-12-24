import { describe, expect, it } from "vitest";
import { isEcho, isFiller, Loudness, whileBusy } from "../server/call/disturbance.ts";
import { say } from "../server/call/phrases.ts";

const said = say("te-IN", "ask_kind");
const near = { said, asked: false, close: true };
describe("words heard while Sakha is busy", () => {
  it.each(["hmm", "Uh.", "హ్మ్", "ఆ", "हम्म", "okay", "అవును", "ठीक है"])("ignores %s", (t) => expect(whileBusy(t, near)).toBe("ignore"));
  it.each(["అన్నా", "hello bro", "music"])("does not stop for %s", (t) => expect(whileBusy(t, near)).toBe("hold"));
  it("does not stop for people further away", () => expect(whileBusy("రేపు సినిమాకి వెళ్దామా అని అడిగాడు", { ...near, close: false })).toBe("hold"));
  it("checks with the model before stopping for talk that is not about the workout", () => expect(whileBusy("రేపు సినిమాకి వెళ్దామా అని అడిగాడు", near)).toBe("check"));
  it("ignores its own voice, even when it is asking about pain", () => {
    expect(whileBusy("కండరం అలసిపోయి మండుతున్నట్టుందా లేక గుచ్చినట్టు నొప్పా", { ...near, asked: true })).toBe("ignore");
    expect(isEcho("నా మోకాలు చాలా నొప్పిగా ఉంది ఇప్పుడు", said)).toBe(false);
  });
  it.each(["నా heels పైకి లేస్తున్నాయి", "20 kilos", "how do I hold the bar"])("stops for %s", (t) => expect(whileBusy(t, near)).toBe("interrupt"));
  it.each(["knee pain", "chest pain", "మోకాలు నొప్పి", "चक्कर"])("always stops for %s, even when quiet", (t) => expect(whileBusy(t, { ...near, close: false })).toBe("interrupt"));
  it.each(["stop", "ఆగండి", "रुको"])("goes quiet for %s", (t) => expect(whileBusy(t, near)).toBe("hush"));
  it("keeps a one-word answer to its question", () => {
    expect(whileBusy("మండుతోంది", { ...near, asked: true })).toBe("hold");
    expect(whileBusy("yes", { ...near, asked: true })).toBe("hold");
    expect(isFiller("yes")).toBe(false);
  });
});
describe("loudness", () => {
  const frame = (db: number) => { const b = Buffer.alloc(3200); const a = 32768 * 10 ** (db / 20); for (let i = 0; i < 1600; i++) b.writeInt16LE(Math.round(i % 2 ? a : -a), i * 2); return b; };
  const hear = (l: Loudness, db: number, n: number) => { for (let i = 0; i < n; i++) l.hear(frame(db)); };
  it("does not count a steady fan as a voice", () => { const l = new Loudness(); hear(l, -35, 400); l.endTurn(false); hear(l, -34, 20); expect(l.close).toBe(false); });
  it("hears the member over the fan, but not someone far away", () => {
    const l = new Loudness(); hear(l, -50, 300); l.endTurn(false);
    hear(l, -20, 20); expect(l.close).toBe(true); l.endTurn(true);
    hear(l, -38, 20); expect(l.close).toBe(false); l.endTurn(false);
    hear(l, -26, 20); expect(l.close).toBe(true);
  });
});
