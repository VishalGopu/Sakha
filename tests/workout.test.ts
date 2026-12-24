import { beforeEach, describe, expect, it } from "vitest";
import { GUIDES } from "../shared/guides.ts";
import type { Decision } from "../server/call/decision.ts";
import { groundNumbers } from "../server/call/decision.ts";
import { Workout } from "../server/call/workout.ts";

const d = (x: Partial<Decision>): Decision => ({
  action: "unclear", reps: -1, weight_kg: -1, number_without_unit: false, feeling: "none", sensation: "none", warning_sign: false, step: "none", chat_reply: "", ...x,
});
let time = 0, w: Workout;
const doSet = (seconds = 30) => { w.startSet(); time += seconds * 1000; w.setDone(); };
beforeEach(() => { time = 1_000_000; w = new Workout("en-IN", "squat", () => time); });

describe("logging", () => {
  it("saves one timed set and starts the rest", () => {
    doSet(40);
    expect(w.apply(d({ action: "log_set", reps: 10, weight_kg: 20 }))).toContain("20 kilos, 10 reps");
    expect(w.state.sets).toEqual([{ reps: 10, weightKg: 20, seconds: 40 }]);
    expect(w.state.phase).toBe("rest");
  });
  it("asks for the missing half and keeps the first", () => {
    doSet();
    expect(w.apply(d({ action: "log_set", reps: 10 }))).toMatch(/weight/i);
    w.apply(d({ action: "log_set", weight_kg: 0 }));
    expect(w.state.sets).toMatchObject([{ reps: 10, weightKg: 0 }]);
  });
  it("saves nothing for a number without a unit", () => {
    doSet();
    expect(w.apply(d({ action: "log_set", reps: 30, number_without_unit: true }))).toContain("reps or kilos");
    expect(w.state.sets).toHaveLength(0);
  });
  it("corrects the last set without adding one", () => {
    doSet(); w.apply(d({ action: "log_set", reps: 10, weight_kg: 20 }));
    w.apply(d({ action: "correct_set", reps: 8 }));
    expect(w.state.sets).toMatchObject([{ reps: 8, weightKg: 20 }]);
  });
  it("does not add a second set when the same thing is said twice", () => {
    doSet(); const log = d({ action: "log_set", reps: 10, weight_kg: 20 });
    w.apply(log); w.apply(log);
    expect(w.state.sets).toHaveLength(1);
  });
  it("rejects impossible numbers", () => {
    doSet(); w.apply(d({ action: "log_set", reps: 5000, weight_kg: 9999 }));
    expect(w.state.sets).toHaveLength(0);
    expect(w.logByHand(1.5, 20)).toBeNull();
  });
  it("mentions very fast reps", () => {
    doSet(8);
    expect(w.apply(d({ action: "log_set", reps: 10, weight_kg: 0 }))).toContain("slower");
  });
});

describe("feelings", () => {
  const thighs = d({ action: "feeling", feeling: "thighs", sensation: "pain_kind_not_said" });
  it("asks before reassuring, then explains, then checks again", () => {
    expect(w.apply(thighs)).toContain("joint");
    expect(w.apply(d({ action: "feeling", sensation: "tired_or_burning" }))).toBe(GUIDES.squat.feelings[0]!.say["en-IN"]);
    doSet();
    expect(w.apply(d({ action: "log_set", reps: 8, weight_kg: 0 }))).toContain("better");
  });
  it("helps with a problem that was phrased as a question", () => {
    expect(w.apply({ ...thighs, action: "question" })).toContain("joint");
  });
  it("stops when the answer is sharp or joint pain", () => {
    w.apply(thighs); w.apply(d({ action: "feeling", sensation: "sharp_or_joint" }));
    expect(w.state).toMatchObject({ phase: "stopped", stop: "trainer" });
  });
  it("stops if it is still unclear after asking twice", () => {
    w.apply(thighs); w.apply(d({})); w.apply(d({}));
    expect(w.state.stop).toBe("trainer");
  });
  it("still asks for the numbers of the set that was interrupted", () => {
    w.startSet(); time += 9000; w.needHelp();
    expect(w.apply(d({ action: "feeling", feeling: "heels" }))).toContain("How much weight");
  });
});

describe("stopping", () => {
  it("blocks sets until the member has seen a trainer", () => {
    w.checkWarning("my knee hurts");
    w.startSet(); expect(w.state.phase).toBe("stopped");
    w.resume(); w.startSet(); expect(w.state.phase).toBe("set");
  });
  it("never resumes after an emergency, and never downgrades it", () => {
    w.checkWarning("my chest hurts"); w.checkWarning("my knee hurts"); w.resume();
    expect(w.state.stop).toBe("emergency");
  });
});

it("says it doesn't know when no guide step answers", () => {
  expect(w.apply(d({ action: "question" }))).toContain("ask your trainer");
});
it("has every guide text in all three languages", () => {
  for (const g of Object.values(GUIDES)) for (const x of [...g.steps, ...g.feelings]) {
    expect(x.say["te-IN"]).toMatch(/[\u0C00-\u0C7F]/); expect(x.say["hi-IN"]).toMatch(/[\u0900-\u097F]/); expect(x.say["en-IN"]).toBeTruthy();
  }
});

describe("numbers the model made up", () => {
  const g = (text: string, x: Partial<Decision>, asked = "log") => groundNumbers(d({ action: "log_set", ...x }), text, asked);
  it("drops a bodyweight nobody mentioned", () => expect(g("ten reps", { reps: 10, weight_kg: 0 })).toMatchObject({ reps: 10, weight_kg: -1, number_without_unit: false }));
  it("keeps bodyweight when it was said", () => expect(g("bodyweight, పది reps", { reps: 10, weight_kg: 0 }).weight_kg).toBe(0));
  it("marks a bare number as unclear", () => expect(g("ముప్పై", { reps: 30, weight_kg: 0 }).number_without_unit).toBe(true));
  it("uses the question to place a bare number", () => expect(g("twenty", { reps: 20 }, "weight")).toMatchObject({ reps: -1, weight_kg: 20, number_without_unit: false }));
});
