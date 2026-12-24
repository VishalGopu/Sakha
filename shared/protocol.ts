// Messages between the browser and the server. Audio travels as binary frames:
// up = 16 kHz mono PCM16 from the microphone, down = 24 kHz mono PCM16 speech.
export type Lang = "te-IN" | "hi-IN" | "en-IN";
export type ExerciseId = "squat" | "curl" | "row";
export type Phase = "talk" | "set" | "rest" | "stopped";

export interface SetLog {
  reps: number;
  weightKg: number; // 0 means bodyweight
  seconds: number | null; // null when the set was not timed
}

export interface CallState {
  exercise: ExerciseId;
  phase: Phase;
  sets: SetLog[];
  setStartedAt: number | null;
  restEndsAt: number | null;
  needsLog: boolean;
  stop: "trainer" | "emergency" | null;
  cue: number | null; // which step of the guide is being explained
}

export type ClientMessage =
  | { type: "start"; lang: Lang; exercise: ExerciseId }
  | { type: "start_set" }
  | { type: "set_done" }
  | { type: "need_help" }
  | { type: "log"; reps: number; weightKg: number }
  | { type: "resume" }
  | { type: "text"; text: string }
  | { type: "end" };

export type ServerMessage =
  | { type: "state"; state: CallState; now: number }
  | { type: "partial"; text: string }
  | { type: "heard"; text: string }
  | { type: "thinking" }
  | { type: "say"; text: string }
  | { type: "stop_audio" }
  | { type: "error"; message: string }
  | { type: "ended"; message: string };
