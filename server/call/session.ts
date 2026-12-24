import type { WebSocket } from "ws";
import { z } from "zod";
import { GUIDES } from "../../shared/guides.ts";
import type { ServerMessage } from "../../shared/protocol.ts";
import { Listener } from "../sarvam/listen.ts";
import { speak } from "../sarvam/speak.ts";
import { decide, type Turn } from "../sarvam/think.ts";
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
      case "start_set": this.interrupt(); this.reply(w.startSet()); break;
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
        this.send({ type: "partial", text });
        // Two words or more means the member is really talking, not a cough or a dropped plate.
        if (this.speaking && text.split(/\s+/).length >= 2) this.interrupt();
      },
      final: (text) => { this.reconnects = 0; void this.understand(text); },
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
    this.listener?.send(pcm);
  }

  private get speaking() { return Date.now() < this.speakingUntil; }
  private interrupt() {
    this.turn.abort();
    this.turn = new AbortController();
    this.speakingUntil = 0;
    this.send({ type: "stop_audio" });
  }

  private async understand(text: string) {
    const w = this.workout;
    if (!w || this.over || w.state.phase === "set") return;
    this.interrupt();
    const { signal } = this.turn;
    this.send({ type: "heard", text });

    const warning = w.checkWarning(text);
    if (warning) { this.remember(text, warning); this.reply(warning); return; }

    this.send({ type: "thinking" });
    let answer: string;
    try {
      const decision = await decide(w, this.history, text, signal);
      if (signal.aborted) return;
      answer = w.apply(decision);
    } catch (e) {
      if (signal.aborted) return;
      console.warn(`think: ${(e as Error).message}`);
      answer = say(w.lang, "not_clear");
    }
    this.remember(text, answer);
    this.reply(answer);
  }

  private remember(user: string, assistant: string) {
    this.history.push({ role: "user", content: user }, { role: "assistant", content: assistant });
    this.history = this.history.slice(-8);
  }

  private reply(text: string | null) {
    this.sendState();
    if (!text || !this.workout) return;
    this.interrupt();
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
    this.turn.abort();
    this.listener?.close();
  }
}
