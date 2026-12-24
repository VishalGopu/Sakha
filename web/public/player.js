// Plays speech as one continuous stream. Scheduling each network chunk separately causes clicks where they join.
const START_AFTER = 2400; // wait for 100 ms of audio (or 100 ms of time) so a slow network doesn't cause gaps
const FADE = 1 / 240; // 10 ms at 24 kHz

class Player extends AudioWorkletProcessor {
  constructor() {
    super();
    this.reset();
    this.gain = 0;
    this.last = 0;
    this.active = false;
    this.port.onmessage = ({ data }) => {
      if (data === "stop") { this.reset(); return; }
      this.queue.push(data);
      this.buffered += data.length;
    };
  }
  reset() { this.queue = []; this.offset = 0; this.buffered = 0; this.running = false; this.waited = 0; }
  process(_, [[out]]) {
    if (!this.running && this.buffered) {
      this.waited += out.length;
      if (this.buffered >= START_AFTER || this.waited >= START_AFTER) { this.running = true; this.gain = 1; }
    }
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      if (this.running && this.buffered) {
        this.last = this.queue[0][this.offset++] / 32768;
        this.buffered--;
        if (this.offset === this.queue[0].length) { this.queue.shift(); this.offset = 0; }
      } else {
        // Ended, stopped or waiting for the network: fade out instead of cutting off with a click.
        this.gain = Math.max(0, this.gain - FADE);
        if (this.running) { this.running = false; this.waited = 0; }
      }
      out[i] = this.last * this.gain;
      peak = Math.max(peak, Math.abs(out[i]));
    }
    const active = this.buffered > 0 || this.gain > 0;
    if (active || this.active) this.port.postMessage({ active, peak });
    this.active = active;
    return true;
  }
}
registerProcessor("player", Player);
