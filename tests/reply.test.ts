import { describe, expect, it } from "vitest";
import { checkReply, needsTrainer, type Freedom } from "../server/call/reply.ts";
const check = (raw: string, freedom: Freedom, base = "Rest now.", known = "") => checkReply(raw, { lang: "en-IN", freedom, base, known });

describe("replies written by the model", () => {
  it("keeps the exact question and drops early advice", () =>
    expect(check("Your thighs hurt when you squat. Go slower to ease it.", "before", "Burning, or sharp?", "my thighs hurt")).toBe("Your thighs hurt when you squat. Burning, or sharp?"));
  it.each(["మీ thigh pain ఇబ్బందిగా ఉంది, అలాగే చేయండి.", "తొడ నొప్పి మామూలే అండి."])("does not say carry on before knowing the pain: %s", (t) =>
    expect(checkReply(t, { lang: "te-IN", freedom: "before", base: "ఏ నొప్పి?", known: "" })).toBeNull());
  it("allows a polite acknowledgement", () => expect(checkReply("తొడలో నొప్పి వస్తోందని అర్థమైంది అండి.", { lang: "te-IN", freedom: "before", base: "ఏ నొప్పి?", known: "తొడ నొప్పి" })).toContain("అర్థమైంది"));
  it("does not invent pain", () => {
    expect(check("Your wrist hurts. Rest now.", "reword")).toBeNull();
    expect(check("Your wrist hurts. Rest now.", "reword", "Rest now.", "my wrist has pain")).not.toBeNull();
  });
  it("does not claim to have talked to the trainer", () => expect(check("Your trainer told me three sets.", "open")).toBeNull());
  it("needs every saved number, and no others", () => {
    const base = "12.5 kilos, 9 reps. Saved.";
    expect(check("Nice, 12.5 kilos for 9 reps is saved.", "reword", base)).toBe("Nice, 12.5 kilos for 9 reps is saved.");
    expect(check("Nice, 9 reps saved.", "reword", base)).toBeNull();
    expect(check("12.5 kilos, 9 reps saved. Do 12 next.", "reword", base)).toBeNull();
  });
  it("must still ask when there is a question", () => expect(check("Good work today.", "reword", "How many reps?")).toBeNull());
  it("never tells someone to lift more", () => {
    expect(check("It trains your biceps. You can increase the weight next time.", "open")).toBe("It trains your biceps.");
    expect(check("Ask your trainer before adding weight.", "open")).toBe("Ask your trainer before adding weight.");
    expect(check("Try 25 kilos.", "open")).toBeNull();
  });
  it("cannot claim to see, suggest supplements or use the wrong language", () => {
    expect(check("I can see your back is round.", "open")).toBeNull();
    expect(check("Take creatine daily.", "open")).toBeNull();
    expect(check("మంచి ప్రశ్న.", "open")).toBeNull();
  });
  it("removes symbols that would be read aloud", () => expect(check("**Great** 💪 work.", "open")).toBe("Great work."));
  it.each(["creatine లేనా?", "should I take steroids", "दवाई ले लूँ?"])("sends %s to the trainer", (t) => expect(needsTrainer(t)).toBe(true));
});
