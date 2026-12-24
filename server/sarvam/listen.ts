import WebSocket from "ws";
import { apiKey } from "./config.ts";

interface Handlers {
  partial(text: string): void;
  final(text: string): void;
  /** Called once when the connection ends for any reason other than close(). */
  lost(reason: string): void;
}

/** Saaras v4 Realtime: send 16 kHz PCM16, get live captions and a final transcript for each turn. */
export class Listener {
  private ws: WebSocket;
  private queue: Buffer[] = [];
  private closed = false;
  private keepAlive: NodeJS.Timeout;

  constructor(keyterms: string[], private on: Handlers) {
    const query = new URLSearchParams({
      model: "saaras:v4", language_code: "auto", mode: "codemix", stream_type: "fast",
      silence_duration_ms: "700", keyterms: JSON.stringify(keyterms),
    });
    this.ws = new WebSocket(`wss://api.sarvam.ai/speech-to-text-realtime/ws?${query}`, {
      headers: { "api-subscription-key": apiKey() }, handshakeTimeout: 8000,
    });
    this.ws.on("open", () => { for (const chunk of this.queue.splice(0)) this.ws.send(chunk); });
    this.ws.on("message", (raw) => this.receive(raw.toString()));
    this.ws.on("error", (e) => this.end(e.message));
    this.ws.on("close", (code) => this.end(`closed ${code}`));
    // The microphone is off during a set, and Saaras closes a silent connection after 60 seconds.
    this.keepAlive = setInterval(() => {
      if (this.ws.readyState === WebSocket.OPEN) this.ws.send('{"event":"ping"}');
    }, 20_000);
  }

  send(pcm: Buffer) {
    if (this.closed) return;
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(pcm);
    else if (this.queue.length < 50) this.queue.push(pcm);
  }

  close() {
    this.closed = true;
    clearInterval(this.keepAlive);
    this.ws.close();
  }

  private receive(raw: string) {
    let e: { event?: string; text?: string; is_fatal?: boolean; message?: string };
    try { e = JSON.parse(raw); } catch { return; }
    const text = e.text?.trim();
    if (e.event === "transcript.partial" && text) this.on.partial(text);
    else if (e.event === "transcript.final" && text) this.on.final(text);
    else if (e.event === "error") {
      console.warn(`saaras: ${e.message}`);
      if (e.is_fatal) this.end(e.message ?? "error");
    }
  }

  private end(reason: string) {
    if (this.closed) return;
    this.close();
    this.on.lost(reason);
  }
}
