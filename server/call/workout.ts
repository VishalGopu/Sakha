import { GUIDES } from "../../shared/guides.ts";
import type { CallState, ExerciseId, Lang, SetLog } from "../../shared/protocol.ts";
import type { Decision } from "./decision.ts";
import { say, weightText, type PhraseId } from "./phrases.ts";
import type { Freedom } from "./reply.ts";
import { findWarning, type Warning } from "./safety.ts";

const REST_SECONDS = 60;
const FAST_REP_SECONDS = 1.5;

/** One exercise in a call. All rules live here; there is no network code, so it is easy to test. */
export class Workout {
  readonly state: CallState;
  /** The set that was just done and still needs its numbers. */
  private pending: { seconds: number | null; reps?: number; weightKg?: number } | null = null;
  /** What we asked last, so a short answer can be understood. */
  asked: "none" | "log" | "reps" | "weight" | "unit" | "feel" | "kind" = "none";
  /** How freely the model may word the reply that apply() just returned. */
  freedom: Freedom = "fixed";
  private feeling: { id: string; tries: number } | null = null;
  private triedFix = false;

  constructor(readonly lang: Lang, exercise: ExerciseId, private readonly now: () => number = Date.now) {
    this.state = { exercise, phase: "talk", sets: [], setStartedAt: null, restEndsAt: null, needsLog: false, stop: null, cue: null };
  }

  private get guide() { return GUIDES[this.state.exercise]; }
  private p(id: PhraseId, vars?: Record<string, string | number>) { return say(this.lang, id, vars); }

  greet(): string {
    this.state.cue = 0;
    return this.p("greet", { exercise: this.guide.name[this.lang], setup: this.guide.steps[0]!.say[this.lang] });
  }

  startSet(): string | null {
    if (this.state.stop) return this.p("still_stopped");
    if (this.state.phase === "set") return null;
    if (this.pending) { this.asked = "log"; return this.p("ask_log"); }
    Object.assign(this.state, { phase: "set", setStartedAt: this.now(), restEndsAt: null, cue: null });
    this.asked = "none"; this.feeling = null;
    return null;
  }

  private finishSet(): boolean {
    if (this.state.phase !== "set") return false;
    const seconds = Math.max(1, Math.round((this.now() - (this.state.setStartedAt ?? this.now())) / 1000));
    this.pending = { seconds };
    Object.assign(this.state, { phase: "rest", setStartedAt: null, restEndsAt: this.now() + REST_SECONDS * 1000, needsLog: true });
    return true;
  }
  setDone(): string | null {
    if (!this.finishSet()) return null;
    this.asked = "log";
    return this.p("ask_log");
  }
  needHelp(): string | null {
    if (!this.finishSet()) return null;
    this.asked = "feel";
    return this.p("whats_wrong");
  }

  /** After a stop, only the member can say they have spoken to a trainer. Emergencies cannot be resumed. */
  resume(): string | null {
    if (this.state.stop !== "trainer") return null;
    Object.assign(this.state, { stop: null, phase: "talk" });
    this.feeling = null; this.asked = "none";
    return this.p("resumed");
  }

  /** Numbers typed or tapped by the member. */
  logByHand(reps: number, weightKg: number): string | null {
    if (!validReps(reps) || !validWeight(weightKg)) return null;
    if (this.pending) return this.save(reps, weightKg);
    return this.correct(reps, weightKg);
  }

  /** Rules that run before the model. Returns the reply if the words contain a warning sign. */
  checkWarning(text: string): string | null {
    const warning = findWarning(text);
    return warning ? this.stop(warning) : null;
  }
  private stop(kind: Exclude<Warning, null>): string {
    if (this.state.stop !== "emergency") this.state.stop = kind;
    Object.assign(this.state, { phase: "stopped", setStartedAt: null, restEndsAt: null, cue: null });
    this.asked = "none"; this.feeling = null;
    return this.p(this.state.stop === "emergency" ? "emergency" : "stop");
  }

  apply(d: Decision): string {
    this.freedom = "reword";
    const answer = this.answer(d);
    if (this.state.stop) this.freedom = "fixed";
    else if (this.asked === "kind") this.freedom = "before";
    return answer;
  }
  private answer(d: Decision): string {
    if (this.state.stop) return this.p(this.state.stop === "emergency" ? "emergency" : "still_stopped");
    if (d.warning_sign) return this.stop("trainer");
    if (this.asked === "kind" && this.feeling) return this.answerKind(d);
    // Clear warning words were already caught by checkWarning, so here we ask instead of guessing.
    if (d.sensation === "sharp_or_joint") return this.askKind(d.feeling);

    const reps = validReps(d.reps) ? d.reps : undefined;
    const weightKg = validWeight(d.weight_kg) ? d.weight_kg : undefined;
    switch (d.action) {
      case "log_set": return this.log(d, reps, weightKg);
      case "correct_set": return reps === undefined && weightKg === undefined
        ? this.p(this.state.sets.length ? "ask_log" : "nothing_to_change")
        : this.pending && !this.state.sets.length ? this.log(d, reps, weightKg) : this.correct(reps, weightKg);
      case "feeling": return this.startFeeling(d);
      case "feels_good": this.asked = "none"; this.triedFix = false; return this.withLogReminder(this.p("good"));
      // Someone who names a problem needs help with it, even if it was phrased as a question.
      case "question": if (d.feeling !== "none") return this.startFeeling(d); return this.explain(d.step) ?? this.open("dont_know");
      case "repeat": return this.explain(d.step) ?? this.explain(this.guide.steps[this.state.cue ?? 0]!.id)!;
      case "wants_to_start": return this.p(this.pending ? "ask_log" : "tap_start");
      case "wants_to_end": return this.p("tap_end");
      case "chat": return this.open("hello");
      default: return this.open("not_clear");
    }
  }

  private open(id: PhraseId): string {
    this.freedom = "open";
    return this.p(id);
  }

  private log(d: Decision, reps?: number, weightKg?: number): string {
    if (!this.pending) {
      if (this.state.sets.length) return this.p("which_set");
      this.pending = { seconds: null }; this.state.needsLog = true;
    }
    if (d.number_without_unit && this.asked !== "reps" && this.asked !== "weight") { this.asked = "unit"; return this.p("ask_unit"); }
    const r = reps ?? this.pending.reps, w = weightKg ?? this.pending.weightKg;
    this.pending.reps = r; this.pending.weightKg = w;
    if (r === undefined && w === undefined) { this.asked = "log"; return this.p("ask_log"); }
    if (r === undefined) { this.asked = "reps"; return this.p("ask_reps"); }
    if (w === undefined) { this.asked = "weight"; return this.p("ask_weight"); }
    return this.save(r, w);
  }

  private save(reps: number, weightKg: number): string {
    const seconds = this.pending?.seconds ?? null;
    const set: SetLog = { reps, weightKg, seconds };
    this.state.sets.push(set);
    this.pending = null;
    if (this.state.phase === "talk") this.state.phase = "rest";
    this.state.restEndsAt ??= this.now() + REST_SECONDS * 1000;
    this.state.needsLog = false;
    this.asked = "feel";
    const fast = seconds !== null && seconds / reps < FAST_REP_SECONDS;
    const parts = [this.p("saved", { reps, weight: weightText(this.lang, weightKg) })];
    if (fast) parts.push(this.p("too_fast"));
    parts.push(this.p(this.triedFix ? "better" : "how_feel"));
    return parts.join(" ");
  }

  private correct(reps?: number, weightKg?: number): string {
    const last = this.state.sets.at(-1);
    if (!last) return this.p("nothing_to_change");
    if (reps !== undefined) last.reps = reps;
    if (weightKg !== undefined) last.weightKg = weightKg;
    return this.p("changed", { reps: last.reps, weight: weightText(this.lang, last.weightKg) });
  }

  private startFeeling(d: Decision): string {
    const f = this.guide.feelings.find((x) => x.id === d.feeling);
    if (f?.kind === "fix") return this.fix(f.id);
    if (d.sensation === "tired_or_burning") { this.feeling = { id: f?.id ?? "other", tries: 0 }; return this.effort(); }
    return this.askKind(d.feeling);
  }
  private askKind(id: string): string {
    this.feeling = { id, tries: 0 };
    this.asked = "kind";
    return this.p("ask_kind");
  }
  private answerKind(d: Decision): string {
    if (d.sensation === "sharp_or_joint") return this.stop("trainer");
    if (d.sensation === "tired_or_burning") return this.effort();
    if (d.sensation === "none" && d.action === "feels_good") return this.effort();
    if (this.feeling!.tries++ < 1) return this.p("ask_kind");
    return this.stop("trainer"); // Still unsure after asking twice: treat it as a warning sign.
  }
  private effort(): string {
    const f = this.guide.feelings.find((x) => x.id === this.feeling?.id);
    this.feeling = null;
    if (f) return this.fix(f.id);
    this.asked = "none";
    return this.withLogReminder(this.p("effort_unknown"));
  }
  private fix(id: string): string {
    const f = this.guide.feelings.find((x) => x.id === id)!;
    this.triedFix = true; this.asked = "none"; this.state.cue = f.step;
    return this.withLogReminder(f.say[this.lang]);
  }
  private withLogReminder(text: string): string {
    if (!this.pending) return text;
    this.asked = "log";
    return `${text} ${this.p("ask_log")}`;
  }

  private explain(stepId: string): string | null {
    const i = this.guide.steps.findIndex((s) => s.id === stepId);
    if (i < 0) return null;
    this.state.cue = i;
    return this.guide.steps[i]!.say[this.lang];
  }
}

const validReps = (n: number) => Number.isInteger(n) && n >= 1 && n <= 100;
const validWeight = (n: number) => Number.isFinite(n) && n >= 0 && n <= 400;
