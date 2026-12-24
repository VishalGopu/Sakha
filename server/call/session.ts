import type { WebSocket } from "ws";
import { z } from "zod";
import { GUIDES } from "../../shared/guides.ts";
import type { ServerMessage } from "../../shared/protocol.ts";
import { Listener } from "../sarvam/listen.ts";
import { speak } from "../sarvam/speak.ts";
import type { Turn } from "../sarvam/chat.ts";
import { wordReply } from "../sarvam/talk.ts";
import { decide } from "../sarvam/think.ts";
import { isAboutWorkout, isEcho, isFiller, Loudness, whileBusy } from "./disturbance.ts";
import { needsTrainer } from "./reply.ts";
import { say } from "./phrases.ts";
import { Workout } from "./workout.ts";

const Message = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), lang: z.enum(["te-IN", "hi-IN", "en-IN"]), exercise: z.enum(["squat", "curl", "row"]) }),
  z.object({ type: z.literal("start_set") }),
  z.object({ type: z.literal("set_done") }),
  z.object({ type: z.literal("need_help") }),
  z.object({ type: z.literal("log"), reps: z.number(), weightKg: z.number() }),
  z.object({ type: z.literal("resume") }),
  z.object({ type: z.literal("text"), text: z.string().trim().min(1).max(300) }),
  z.object({ type: z.literal("end") }),
]);

const MAX_CALL_MS = 30 * 60_000;
const MAX_RECONNECTS = 5;

/** One live call: microphone audio in, captions, state and speech out. */
export class CallSession {
  private workout: Workout | null = null;
  private listener: Listener | null = null;
  private history: Turn[] = [];
  private turn = new AbortController();
  private speakingUntil = 0;
  private reconnects = 0;
  private loudness = new Loudness();
  private said = "";
  /** The words being answered right now, until the reply is ready. */
  private answering: string | null = null;
  /** Short or quiet words heard while Sakha was busy. Answered once Sakha finishes. */
  private held = "";
  private heldTimer: NodeJS.Timeout | undefined;
  private strongPartials = 0;
  private over = false;
  private limit = setTimeout(() => this.finish("This call reached its 30 minute limit. Start a new one to continue."), MAX_CALL_MS);

  constructor(private socket: WebSocket) {
    socket.on("message", (data, isBinary) => {
      if (isBinary) this.hear(data as Buffer);
      else this.receive(data.toString());
    });
    socket.on("close", () => this.dispose());
    socket.on("error", () => this.dispose());
  }

  private send(m: ServerMessage) {
    if (this.socket.readyState === 1) this.socket.send(JSON.stringify(m));
  }
  private sendState() {
    if (this.workout) this.send({ type: "state", state: this.workout.state, now: Date.now() });
  }

  private receive(raw: string) {
    let parsed;
    try { parsed = Message.safeParse(JSON.parse(raw)); } catch { return; }
    if (!parsed.success) return;
    const m = parsed.data;
    if (m.type === "start") {
      if (this.workout) return;
      this.workout = new Workout(m.lang, m.exercise);
      this.connect();
      this.reply(this.workout.greet());
      return;
    }
    const w = this.workout;
    if (!w) return;
    switch (m.type) {
      case "start_set": this.interrupt(); this.dropHeld(); this.reply(w.startSet()); break;
      case "set_done": this.reply(w.setDone()); break;
      case "need_help": this.reply(w.needHelp()); break;
      case "log": this.reply(w.logByHand(m.reps, m.weightKg)); break;
      case "resume": this.reply(w.resume()); break;
      case "text": void this.understand(m.text); break;
      case "end": this.finish(""); break;
    }
  }

  private connect() {
    const g = GUIDES[this.workout!.state.exercise];
    const terms = [g.name["en-IN"], "reps", "kilos", "set", "bodyweight", "dumbbell", "thigh", "knee", "shoulder", "lower back", "pain", "burning"];
    this.listener = new Listener(terms, {
      partial: (text) => {
        if (this.workout?.state.phase === "set") return;
        if (!this.busy) { if (!isFiller(text)) this.send({ type: "partial", text }); return; }
        // Captions can flicker on noise, so Sakha only stops when two in a row look like real speech.
        this.strongPartials = this.judge(text) === "interrupt" ? this.strongPartials + 1 : 0;
        if (this.strongPartials >= 2 && this.speaking) { this.interrupt(); this.send({ type: "partial", text }); }
      },
      final: (text) => { this.reconnects = 0; this.heard(text); },
      lost: (reason) => {
        if (this.over) return;
        console.warn(`listener lost: ${reason}`);
        if (++this.reconnects > MAX_RECONNECTS) {
          this.send({ type: "error", message: "Sakha can't hear you right now. You can still use the buttons." });
          return;
        }
        setTimeout(() => { if (!this.over) this.connect(); }, 400 * this.reconnects);
      },
    });
  }

  private hear(pcm: Buffer) {
    // Nothing is listened to during a set, even if the browser keeps sending.
    if (!this.workout || this.workout.state.phase === "set" || pcm.length > 16_000) return;
    this.loudness.hear(pcm);
    this.listener?.send(pcm);
  }

  private get speaking() { return Date.now() < this.speakingUntil; }
  private get busy() { return this.speaking || this.answering !== null; }
  private judge(text: string) {
    return whileBusy(text, { said: this.said, asked: this.workout!.asked !== "none", close: this.loudness.close });
  }

  /** Decides whether a finished turn deserves an answer, and whether it may stop Sakha. */
  private heard(text: string) {
    if (!this.workout || this.over || this.workout.state.phase === "set") return;
    this.strongPartials = 0;
    const { close } = this.loudness;
    const verdict = this.busy ? this.judge(text)
      : isFiller(text) || (Date.now() < this.speakingUntil + 2500 && isEcho(text, this.said)) ? "ignore" : "interrupt";
    this.loudness.endTurn(verdict === "interrupt" && close && text.split(/\s+/).length >= 3);
    if (verdict === "interrupt") {
      // Keep what came just before, so "20 kilos" ... "and 10 reps" is answered as one.
      const all = [this.answering, this.held, text].filter(Boolean).join(" ");
      this.dropHeld();
      void this.understand(all, !close || !isAboutWorkout(all), !close);
      return;
    }
    this.send({ type: "partial", text: "" });
    if (verdict === "hush") { this.dropHeld(); this.answering = null; this.interrupt(); }
    if (verdict === "check" && this.answering === null) { void this.understand(text, true, true); return; }
    if (verdict === "hold" || verdict === "check") { this.held = `${this.held} ${text}`.trim().slice(-300); this.answerHeldLater(); }
  }
  private answerHeldLater() {
    clearTimeout(this.heldTimer);
    this.heldTimer = setTimeout(() => {
      if (this.busy) { this.answerHeldLater(); return; }
      const text = this.held;
      this.held = "";
      if (text) void this.understand(text, true, true);
    }, 150);
  }
  private dropHeld() {
    clearTimeout(this.heldTimer);
    this.held = "";
  }

  private interrupt() {
    this.turn.abort();
    this.turn = new AbortController();
    this.speakingUntil = 0;
    this.send({ type: "stop_audio" });
  }

  /**
   * doubtful: it may not have been meant for Sakha. Nothing on screen or in the voice changes
   * until the model says it was, so talk nearby cannot disturb the call.
   * unlikely: also skip the "say it once more" and small talk replies.
   */
  private async understand(text: string, doubtful = false, unlikely = false) {
    const w = this.workout;
    if (!w || this.over || w.state.phase === "set") return;
    const warning = w.checkWarning(text);
    if (!doubtful || warning) { this.interrupt(); this.send({ type: "heard", text }); }
    if (warning) { this.remember(text, warning); this.reply(warning); return; }

    const { signal } = this.turn;
    if (!doubtful) { this.answering = text; this.send({ type: "thinking" }); }
    let answer: string;
    try {
      const decision = await decide(w, this.history, text, signal);
      if (signal.aborted || (w.state.phase as string) === "set") return;
      const { action } = decision;
      if (action === "not_for_sakha" || (unlikely && (action === "unclear" || action === "chat"))) { this.stayQuiet(); return; }
      if (doubtful) this.send({ type: "heard", text });
      answer = w.apply(decision);
      this.sendState();
      // These words are dealt with now, so they must not be joined to whatever is said next.
      this.answering = "";
      if (!needsTrainer(text)) {
        const checked = answer;
        answer = await wordReply(w, this.history, text, checked, signal);
        if (signal.aborted) { this.remember(text, checked); return; }
      }
    } catch (e) {
      if (signal.aborted) return;
      console.warn(`think: ${(e as Error).message}`);
      if (doubtful) return;
      answer = say(w.lang, "no_answer");
    }
    this.remember(text, answer);
    this.reply(answer);
  }
  private stayQuiet() {
    this.answering = null;
    this.send({ type: "partial", text: "" });
  }

  private remember(user: string, assistant: string) {
    this.history.push({ role: "user", content: user }, { role: "assistant", content: assistant });
    this.history = this.history.slice(-8);
  }

  private reply(text: string | null) {
    this.sendState();
    this.answering = null;
    if (!text || !this.workout) return;
    this.interrupt();
    this.said = text;
    this.speakingUntil = Date.now() + 1500; // Until the first audio arrives and sets the real end.
    this.send({ type: "say", text });
    void this.play(text, this.turn.signal);
  }

  private async play(text: string, signal: AbortSignal) {
    try {
      let end = Date.now();
      for await (const chunk of speak(text, this.workout!.lang, signal)) {
        if (signal.aborted || this.socket.readyState !== 1) return;
        this.socket.send(chunk);
        end = Math.max(end, Date.now()) + chunk.length / 48; // 48 bytes per millisecond at 24 kHz
        this.speakingUntil = end + 300;
      }
    } catch (e) {
      if (signal.aborted) return;
      console.warn(`speak: ${(e as Error).message}`);
      this.send({ type: "error", message: "The voice isn't working right now. Read the reply on screen." });
    }
  }

  private finish(message: string) {
    this.send({ type: "ended", message });
    this.socket.close();
    this.dispose();
  }
  private dispose() {
    this.over = true;
    clearTimeout(this.limit);
    clearTimeout(this.heldTimer);
    this.turn.abort();
    this.listener?.close();
  }
}
