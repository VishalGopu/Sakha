import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { GUIDES } from "../../shared/guides.ts";
import type { CallState, ExerciseId, Lang } from "../../shared/protocol.ts";
import type { CallAudio } from "./audio.ts";
import { useCall } from "./useCall.ts";

const LANGS: [Lang, string][] = [["te-IN", "తెలుగు"], ["hi-IN", "हिन्दी"], ["en-IN", "English"]];
const EXERCISES: [ExerciseId, string][] = [["squat", "No equipment needed"], ["curl", "A pair of dumbbells"], ["row", "Cable row machine"]];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const kilos = (kg: number) => (kg === 0 ? "Bodyweight" : `${kg} kg`);

export function App() {
  const call = useCall();
  const [lang, setLang] = useState<Lang>("te-IN");
  const [exercise, setExercise] = useState<ExerciseId>("squat");

  if (call.status !== "idle") return <Call call={call} lang={lang} exercise={exercise} />;
  if (call.summary?.sets.length) return <Summary state={call.summary} notice={call.notice} onDone={call.clearSummary} />;
  return (
    <main className="home">
      <header>
        <h1>Sakha</h1>
        <p>Do your set. If something feels wrong, just say it.</p>
      </header>
      <fieldset>
        <legend>Sakha speaks</legend>
        <div className="langs">
          {LANGS.map(([id, name]) => (
            <label key={id}><input type="radio" name="lang" checked={lang === id} onChange={() => setLang(id)} /><span lang={id}>{name}</span></label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Exercise</legend>
        <div className="exercises">
          {EXERCISES.map(([id, need]) => (
            <label key={id}><input type="radio" name="exercise" checked={exercise === id} onChange={() => setExercise(id)} />
              <span><b>{GUIDES[id].name["en-IN"]}</b><small>{need}</small></span></label>
          ))}
        </div>
      </fieldset>
      {call.notice && <p className="notice" role="alert">{call.notice}</p>}
      <button className="primary" onClick={() => void call.start(lang, exercise)}>Start call</button>
      <p className="fine">Your voice is sent to Sarvam AI to understand it. Sakha doesn't save recordings. It can't see you or diagnose injuries.</p>
    </main>
  );
}

function Call({ call, lang, exercise }: { call: ReturnType<typeof useCall>; lang: Lang; exercise: ExerciseId }) {
  const { state, send, audio } = call;
  const guide = GUIDES[exercise];
  const phase = state?.phase ?? "talk";
  const now = useNow(phase === "set" || phase === "rest") + call.clockOffset;
  const setSeconds = state?.setStartedAt ? Math.max(0, (now - state.setStartedAt) / 1000) : 0;
  const restLeft = state?.restEndsAt ? Math.max(0, Math.ceil((state.restEndsAt - now) / 1000)) : 0;
  const rested = useRef<number | null>(null);
  useEffect(() => {
    if (phase !== "rest" || !state?.restEndsAt || restLeft > 0 || rested.current === state.restEndsAt) return;
    rested.current = state.restEndsAt;
    audio.current?.chime();
  }, [phase, restLeft, state?.restEndsAt, audio]);

  const cue = state?.cue;
  const step = cue != null ? guide.steps[cue] : undefined;
  const big = phase === "set" ? clock(setSeconds) : phase === "rest" && restLeft > 0 ? clock(restLeft) : null;
  return (
    <main className={`call ${phase}`}>
      <header>
        <h1>{guide.name["en-IN"]}</h1>
        <p>{phase === "stopped" ? "Stopped" : phase === "set" ? `Set ${state!.sets.length + 1}` : phase === "rest" ? (restLeft > 0 ? "Rest" : "Rest is over") : "Ready when you are"}</p>
      </header>

      <Plate audio={audio} phase={phase} thinking={call.thinking} connecting={call.status === "connecting" || !state}
        muted={call.muted || call.micOff} rest={phase === "rest" ? restLeft / 60 : null} big={big} />

      <div className="caption" aria-live="polite">
        {phase === "set" ? null : call.partial ? <p className="you">{call.partial}</p>
          : call.line ? <p className={call.line.who} lang={call.line.who === "sakha" ? lang : undefined}>{call.line.text}</p> : null}
        {phase === "set" && <p className="sakha">The microphone is off. Tap Set done when you finish.</p>}
      </div>
      {(call.notice || call.micOff) && <p className="notice" role="alert">{call.notice || "Sakha can't use the microphone. Allow it in your browser settings, or type below."}</p>}

      {step && phase !== "set" && phase !== "stopped" && (
        <section className="step" aria-label="How to do it">
          <h2 lang={lang}>{step.title[lang]}</h2><p lang={lang}>{step.say[lang]}</p>
        </section>
      )}
      {state && phase !== "set" && phase !== "stopped" && <LogForm key={`${state.sets.length}-${state.needsLog}`} state={state} onLog={(reps, weightKg) => send({ type: "log", reps, weightKg })} />}
      {call.micOff && phase !== "set" && <TypeBox onSend={(text) => send({ type: "text", text })} />}

      <footer>
        {state && phase === "set" && <>
          <button className="primary" onClick={() => send({ type: "set_done" })}>Set done</button>
          <button className="plain" onClick={() => send({ type: "need_help" })}>Something feels wrong</button>
        </>}
        {state && (phase === "talk" || phase === "rest") && !state.needsLog && <button className="primary" onClick={() => send({ type: "start_set" })}>Start set {state.sets.length + 1}</button>}
        {state?.stop === "trainer" && <button className="primary" onClick={() => send({ type: "resume" })}>My trainer says I can continue</button>}
        {state?.stop === "emergency" && <a className="primary" href="tel:112">Call 112</a>}
        <div className="controls">
          {!call.micOff && phase !== "set" && <button className="plain" aria-pressed={call.muted} onClick={call.toggleMute}>{call.muted ? "Unmute" : "Mute"}</button>}
          <button className="plain" onClick={call.end}>End</button>
        </div>
      </footer>
    </main>
  );
}

/** The voice shown as a weight plate. Its rim follows the voice, or empties as rest runs out. */
function Plate({ audio, phase, thinking, connecting, muted, rest, big }: { audio: RefObject<CallAudio | null>; phase: string; thinking: boolean; connecting: boolean; muted: boolean; rest: number | null; big: string | null }) {
  const ref = useRef<SVGSVGElement>(null);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    let frame = 0, smooth = 0, was = false;
    const draw = () => {
      const a = audio.current;
      smooth += ((phase === "set" ? 0 : a?.level ?? 0) - smooth) * 0.25;
      ref.current?.style.setProperty("--level", smooth.toFixed(3));
      const is = a?.speaking ?? false;
      if (is !== was) setSpeaking(was = is);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [audio, phase]);
  const label = connecting ? "Connecting" : phase === "set" ? "" : speaking ? "Speaking" : thinking ? "Thinking" : muted ? "Muted" : "Listening";
  return (
    <div className="plate">
      <svg ref={ref} viewBox="0 0 300 300" className={thinking ? "thinking" : ""} aria-hidden="true">
        <circle className="halo" cx="150" cy="150" r="118" />
        <circle className="disc" cx="150" cy="150" r="118" />
        {rest !== null && rest > 0 && <circle className="rim" cx="150" cy="150" r="109" pathLength="1" strokeDasharray={`${Math.min(1, rest)} 1`} transform="rotate(-90 150 150)" />}
        <circle className="groove" cx="150" cy="150" r="96" />
        <g className="slots">{[0, 120, 240].map((r) => <path key={r} d="M118 73 A84 84 0 0 1 182 73" transform={`rotate(${r} 150 150)`} />)}</g>
        {!big && <><circle className="hub" cx="150" cy="150" r="34" /><circle className="hole" cx="150" cy="150" r="17" /></>}
      </svg>
      {big && <strong role="timer">{big}</strong>}
      <span className="status" role="status">{label}</span>
    </div>
  );
}

function LogForm({ state, onLog }: { state: CallState; onLog: (reps: number, kg: number) => void }) {
  const last = state.sets.at(-1);
  const [open, setOpen] = useState(state.needsLog);
  if (!state.needsLog && !last) return null;
  if (!open) return <button className="logged" onClick={() => setOpen(true)}><span>Set {state.sets.length}: {kilos(last!.weightKg)}, {last!.reps} reps{last!.seconds ? `, ${clock(last!.seconds)}` : ""}</span><u>Change</u></button>;
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onLog(Number(f.get("reps")), Number(f.get("kg")));
    if (!state.needsLog) setOpen(false);
  };
  return (
    <form className="log" onSubmit={submit}>
      <label>Kilos<input name="kg" type="number" inputMode="decimal" min="0" max="400" step="0.5" required defaultValue={last?.weightKg ?? 0} /></label>
      <label>Reps<input name="reps" type="number" inputMode="numeric" min="1" max="100" required defaultValue={last?.reps ?? 10} /></label>
      <button>Save</button>
    </form>
  );
}

function TypeBox({ onSend }: { onSend: (t: string) => void }) {
  return (
    <form className="type" onSubmit={(e) => {
      e.preventDefault();
      const input = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
      if (input.value.trim()) onSend(input.value.trim());
      input.value = "";
    }}>
      <input name="text" aria-label="Type to Sakha" placeholder="My thighs are burning" maxLength={300} autoComplete="off" /><button>Send</button>
    </form>
  );
}

function Summary({ state, notice, onDone }: { state: CallState; notice: string; onDone: () => void }) {
  const timed = state.sets.reduce((s, x) => s + (x.seconds ?? 0), 0);
  return (
    <main className="home">
      <header><h1>{GUIDES[state.exercise].name["en-IN"]}</h1><p>{state.sets.length} {state.sets.length === 1 ? "set" : "sets"}, {clock(timed)} of lifting</p></header>
      {notice && <p className="notice" role="alert">{notice}</p>}
      {state.stop && <p className="notice">You stopped because of pain. Talk to your trainer before doing this again.</p>}
      <table><thead><tr><th>Set</th><th>Weight</th><th>Reps</th><th>Time</th></tr></thead>
        <tbody>{state.sets.map((s, i) => <tr key={i}><td>{i + 1}</td><td>{kilos(s.weightKg)}</td><td>{s.reps}</td><td>{s.seconds ? clock(s.seconds) : "Not timed"}</td></tr>)}</tbody></table>
      <button className="primary" onClick={onDone}>Done</button>
    </main>
  );
}

function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);
  return now;
}
