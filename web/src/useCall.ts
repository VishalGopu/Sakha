import { useCallback, useEffect, useRef, useState } from "react";
import type { CallState, ClientMessage, ExerciseId, Lang, ServerMessage } from "../../shared/protocol.ts";
import { CallAudio } from "./audio.ts";

export type Line = { who: "you" | "sakha"; text: string };

export function useCall() {
  const [status, setStatus] = useState<"idle" | "connecting" | "live">("idle");
  const [state, setState] = useState<CallState | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [partial, setPartial] = useState("");
  const [line, setLine] = useState<Line | null>(null);
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState("");
  const [muted, setMuted] = useState(false);
  const [micOff, setMicOff] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const audio = useRef<CallAudio | null>(null);
  const [summary, setSummary] = useState<CallState | null>(null);
  const latest = useRef<CallState | null>(null);

  const send = useCallback((m: ClientMessage) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(m));
  }, []);

  const close = useCallback((message: string) => {
    const s = socket.current;
    socket.current = null;
    s?.close();
    audio.current?.close();
    audio.current = null;
    setStatus("idle"); setThinking(false); setPartial(""); setLine(null); setState(null); setMuted(false); setMicOff(false);
    setNotice(message);
    setSummary(latest.current);
    latest.current = null;
  }, []);

  const start = useCallback(async (lang: Lang, exercise: ExerciseId) => {
    setStatus("connecting"); setNotice(""); setSummary(null);
    const sound = new CallAudio();
    audio.current = sound;
    let micError = false;
    try {
      await sound.start((pcm) => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(pcm); });
    } catch { micError = true; }
    if (audio.current !== sound) return;
    setMicOff(micError);

    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/call`);
    ws.binaryType = "arraybuffer";
    socket.current = ws;
    ws.onopen = () => { setStatus("live"); send({ type: "start", lang, exercise }); };
    ws.onclose = () => { if (socket.current === ws) close("The call was cut off. Check your internet and start again."); };
    ws.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) { sound.play(data); return; }
      const m = JSON.parse(data as string) as ServerMessage;
      switch (m.type) {
        case "state": latest.current = m.state; setState(m.state); setClockOffset(m.now - Date.now()); break;
        case "partial": setPartial(m.text); if (!m.text) setThinking(false); break;
        case "heard": setPartial(""); setLine({ who: "you", text: m.text }); break;
        case "thinking": setThinking(true); break;
        case "say": setThinking(false); setNotice(""); setLine({ who: "sakha", text: m.text }); break;
        case "stop_audio": sound.stopPlaying(); break;
        case "error": setNotice(m.message); break;
        case "ended": close(m.message); break;
      }
    };
  }, [close, send]);

  const toggleMute = useCallback(() => setMuted((m) => { if (audio.current) audio.current.muted = !m; return !m; }), []);

  // Keep the phone screen on: the microphone stops if the page is hidden.
  useEffect(() => {
    if (status !== "live") return;
    let lock: WakeLockSentinel | undefined;
    const request = () => { if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {}); };
    request();
    document.addEventListener("visibilitychange", request);
    return () => { document.removeEventListener("visibilitychange", request); void lock?.release(); };
  }, [status]);

  useEffect(() => () => { socket.current?.close(); audio.current?.close(); }, []);

  return { status, state, clockOffset, partial, line, thinking, notice, muted, micOff, summary, audio, start, send, toggleMute, end: () => { send({ type: "end" }); close(""); }, clearSummary: () => setSummary(null) };
}
